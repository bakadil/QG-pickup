// Envoi d'un e-mail par SMTP, sans dépendance (Node 22+).
// Sert uniquement à envoyer le compte rendu de réunion à Aba lui-même (décision d'Aba, 21/12).
// Gmail : smtp.gmail.com, port 465 (TLS direct) et un mot de passe d'application.
import net from 'node:net';
import tls from 'node:tls';
import { randomUUID } from 'node:crypto';

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const enTete = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const adresseValide = (a) => typeof a === 'string' && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(a);

// Lit les réponses du serveur SMTP (une réponse peut tenir sur plusieurs lignes « 250-… »).
function lecteur(socket) {
  let tampon = '', attente = null;
  const reponses = [];
  const servir = () => {
    while (attente && reponses.length) { const a = attente; attente = null; a.ok(reponses.shift()); }
  };
  const surDonnees = (d) => {
    tampon += d.toString('utf8');
    let i;
    while ((i = tampon.indexOf('\r\n')) >= 0) {
      const ligne = tampon.slice(0, i); tampon = tampon.slice(i + 2);
      const m = ligne.match(/^(\d{3})([ -])(.*)$/);
      if (!m) continue;
      (surDonnees.bloc ??= []).push(m[3]);
      if (m[2] === ' ') { reponses.push({ code: Number(m[1]), texte: surDonnees.bloc.join('\n') }); surDonnees.bloc = null; }
    }
    servir();
  };
  return {
    brancher(s) { s.on('data', surDonnees); },
    lire(delai = 30000) {
      return new Promise((ok, ko) => {
        const minuteur = setTimeout(() => { attente = null; ko(new Error('Le serveur de mail ne répond pas.')); }, delai);
        attente = { ok: (r) => { clearTimeout(minuteur); ok(r); } };
        servir();
      });
    },
  };
}

export async function envoyerMail({ hote, port = 465, securise = true, utilisateur, motDePasse, de, a, sujet, texte }) {
  if (!hote || !adresseValide(de) || !adresseValide(a)) throw new Error('Adresse ou serveur de mail invalide.');
  let socket = securise
    ? tls.connect({ host: hote, port, servername: hote })
    : net.connect({ host: hote, port });
  socket.setTimeout(60000, () => socket.destroy(new Error('Délai dépassé')));
  const erreurs = [];
  socket.on('error', (e) => erreurs.push(e));
  let l = lecteur(socket); l.brancher(socket);
  const commande = async (ligne, attendus) => {
    if (ligne != null) socket.write(`${ligne}\r\n`);
    const r = await l.lire();
    if (erreurs.length) throw erreurs[0];
    if (!attendus.includes(r.code)) throw new Error(`Le serveur de mail a refusé (${r.code}) : ${r.texte.slice(0, 200)}`);
    return r;
  };
  try {
    await commande(null, [220]);
    let ehlo = await commande('EHLO qg-pickup.local', [250]);
    // Sans TLS direct : on passe en STARTTLS si le serveur le propose (jamais d'identifiants en clair sur un serveur distant).
    if (!securise && /STARTTLS/i.test(ehlo.texte)) {
      await commande('STARTTLS', [220]);
      socket.removeAllListeners('data');
      socket = tls.connect({ socket, servername: hote });
      socket.on('error', (e) => erreurs.push(e));
      l = lecteur(socket); l.brancher(socket);
      await new Promise((ok, ko) => { socket.once('secureConnect', ok); socket.once('error', ko); });
      ehlo = await commande('EHLO qg-pickup.local', [250]);
    }
    if (utilisateur && motDePasse) {
      if (!socket.encrypted && !['127.0.0.1', 'localhost'].includes(hote)) throw new Error('Connexion non chiffrée : identifiants non envoyés.');
      await commande(`AUTH PLAIN ${b64(`\0${utilisateur}\0${motDePasse}`)}`, [235]);
    }
    await commande(`MAIL FROM:<${de}>`, [250]);
    await commande(`RCPT TO:<${a}>`, [250, 251]);
    await commande('DATA', [354]);
    const corps = b64(texte).replace(/.{1,76}/g, '$&\r\n');
    const message = [
      `From: QG Pick'Up <${de}>`, `To: <${a}>`, `Subject: ${enTete(sujet)}`, `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${randomUUID()}@qg-pickup.local>`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: base64', '', corps,
    ].join('\r\n');
    await commande(`${message}\r\n.`, [250]);
    await commande('QUIT', [221]).catch(() => {});
  } finally { socket.end(); }
}
