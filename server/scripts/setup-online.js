// Prepares the ONLINE database. Run in your own terminal:  npm run setup:online
// 1) asks for the Atlas connection string (typing is hidden)  2) loads the demo shop into it
// 3) saves the server secrets in server/.env.render (ignored by git)
import dns from 'node:dns';
import path from 'node:path';
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { buildMongoUri, hasRealData, loadOrCreateSecrets, writeSecretsFile } from '../src/seed/onlineSetup.js';

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env.render');

function ask(question, { hidden = false } = {}) {
  process.stdout.write(question);
  const output = hidden ? new Writable({ write: (_c, _e, cb) => cb() }) : process.stdout;
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve, reject) => {
    let done = false;
    rl.on('SIGINT', () => rl.close());
    rl.on('close', () => { if (!done) reject(new Error('Cancelled. Nothing was changed.')); });
    rl.question('', (answer) => { done = true; rl.close(); if (hidden) console.log(`(received ${answer.trim().length} characters)`); resolve(answer); });
  });
}

// family: 4 = use IPv4. Atlas rejects IPv6, which many mobile networks prefer (looks like an IP block).
const BLOCKED = /whitelist|server selection|ReplicaSetNoPrimary|timed out|Could not connect|alert internal error|SSL alert/i;

async function connect(uri) {
  // Atlas needs a minute to apply Network Access changes, so keep trying for a while.
  for (let attempt = 1; ; attempt++) {
    try {
      return await mongoose.connect(uri, { serverSelectionTimeoutMS: 12000, family: 4 });
    } catch (err) {
      await mongoose.disconnect();
      if (/querySrv|queryTxt/.test(err.message) && attempt === 1) {
        dns.setServers(['1.1.1.1', '8.8.8.8']); // some home routers cannot look up Atlas addresses
      } else if (!BLOCKED.test(err.message) || attempt >= 7) {
        throw err;
      } else {
        console.log('Atlas is not letting us in yet, trying again...');
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  }
}

function explain(err) {
  const msg = String(err?.message ?? err);
  if (/bad auth|authentication failed/i.test(msg)) return 'Atlas refused the username or password. Reset the password under Database Access and try again.';
  if (/querySrv|ENOTFOUND|queryTxt/i.test(msg)) return 'Could not find that cluster. Check the connection string and your internet.';
  if (BLOCKED.test(msg)) return 'Could not reach the database. In Atlas open Network Access, add 0.0.0.0/0, wait 1 minute and try again.';
  return msg.replace(/\/\/[^@\s]*@/g, '//***@'); // never echo a password
}

try {
  console.log('\nBlinkOpen online setup. What you paste stays hidden and is only saved on this laptop.\n');
  // ATLAS_URI may hold the address WITHOUT the password, so only the password must be pasted.
  const raw = process.env.ATLAS_URI || await ask('Paste the Atlas connection string, then press Enter: ', { hidden: true });
  let result = buildMongoUri(raw);
  const askPassword = result.needsPassword;
  for (let attempt = 1; ; attempt++) {
    try {
      if (askPassword) {
        result = buildMongoUri(raw, await ask('Paste the database PASSWORD (right-click), then press Enter: ', { hidden: true }));
        if (result.needsPassword) throw new Error('No password received.');
      }
      console.log('Connecting...');
      await connect(result.uri);
      break;
    } catch (err) {
      await mongoose.disconnect();
      if (!askPassword || attempt >= 5 || /Cancelled/.test(err.message)) throw err;
      console.log(`\nThat did not work: ${explain(err)}\nTry again.\n`);
    }
  }

  if (await hasRealData(mongoose.connection.db)) {
    const answer = await ask('This database already has orders or customers. Type WIPE to erase them: ');
    if (answer.trim() !== 'WIPE') throw new Error('Stopped. Nothing was changed.');
  }

  const secrets = loadOrCreateSecrets(FILE);
  writeSecretsFile(FILE, result.uri, secrets);
  Object.assign(process.env, {
    NODE_ENV: 'development', // only for this script: allows seeding
    MONGO_URI: result.uri, CLIENT_URL: 'http://localhost:5173',
    JWT_ACCESS_SECRET: secrets.JWT_ACCESS_SECRET, JWT_REFRESH_SECRET: secrets.JWT_REFRESH_SECRET,
    SEED_ADMIN_PASSWORD: secrets.ADMIN_PASSWORD,
  });
  const { seed } = await import('../src/seed/seed.js');
  const done = await seed();
  console.log(`\nDONE: ${done.products} products, ${done.categories} categories, ${done.users} demo accounts are online.`);
  console.log(`Your private values are in: ${FILE}`);
  console.log('Now tell Claude "database done". Do not paste that file in the chat.\n');
} catch (err) {
  console.error(`\nNOT DONE: ${explain(err)}\n`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
