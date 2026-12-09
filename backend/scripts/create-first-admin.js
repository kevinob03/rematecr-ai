import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import bcrypt from 'bcryptjs';
import { openDatabase, initializeDatabase } from '../src/config/database.js';
import { loadEnvironment, readConfig } from '../src/config/env.js';
import { policies } from '../src/services/account-policies.js';

function ask(question) {
  const terminal = readline.createInterface({ input: stdin, output: stdout });
  return terminal.question(question).finally(() => terminal.close());
}

function askSecret(label) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Ejecutá este comando en una terminal interactiva para ingresar la contraseña sin mostrarla.');
  }
  stdout.write(label);
  return new Promise((resolve, reject) => {
    let secret = '';
    const finish = (error) => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
      if (error) reject(error);
      else resolve(secret);
    };
    const onData = (buffer) => {
      for (const character of buffer.toString('utf8')) {
        if (character === '\u0003') return finish(new Error('Operación cancelada.'));
        if (character === '\r' || character === '\n') return finish();
        if (character === '\u007f' || character === '\b') secret = secret.slice(0, -1);
        else if (character >= ' ') secret += character;
      }
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function main() {
  loadEnvironment();
  const config = readConfig();
  if (!config.databaseUrl || config.demoData) {
    throw new Error('DATABASE_URL debe apuntar a la base remota y DEMO_DATA debe ser 0.');
  }
  stdout.write('Este comando crea la primera cuenta administradora. Solo funciona si aún no existe una cuenta admin.\n\n');
  for (const policy of policies) {
    stdout.write(`${policy.title}\n`);
    for (const section of policy.sections) {
      stdout.write(`\n${section.title}\n`);
      for (const paragraph of section.paragraphs) stdout.write(`${paragraph}\n`);
    }
    for (const reference of policy.references ?? []) stdout.write(`Referencia oficial: ${reference.label} (${reference.url})\n`);
    stdout.write('\n');
  }
  const accepted = (await ask('Si aceptás estos textos para tu cuenta administradora, escribí SI: ')).trim();
  if (accepted !== 'SI') throw new Error('No se creó ninguna cuenta porque no se aceptaron las políticas.');

  const name = (await ask('Nombre para mostrar: ')).trim();
  const email = (await ask('Correo de la cuenta: ')).trim().toLowerCase();
  const password = await askSecret('Contraseña (12 a 72 bytes; no se mostrará): ');
  const confirmation = await askSecret('Repetí la contraseña: ');
  if (!name || name.length > 120) throw new Error('El nombre debe tener entre 1 y 120 caracteres.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error('Ingresá un correo válido.');
  if (password !== confirmation) throw new Error('Las contraseñas no coinciden.');
  if (Buffer.byteLength(password) < 12 || Buffer.byteLength(password) > 72) throw new Error('La contraseña debe tener entre 12 y 72 bytes.');

  const db = await openDatabase(config);
  try {
    await initializeDatabase(db, { demoData: false, production: false });
    const hash = await bcrypt.hash(password, 12);
    await db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(732109481)');
      const existingAdmin = await tx.query("SELECT 1 FROM users WHERE role_id='admin' LIMIT 1");
      if (existingAdmin.rows.length) throw new Error('Ya existe una cuenta administradora; no se creó otra.');
      const created = await tx.query(`INSERT INTO users(name,email,password_hash,role_id)
        VALUES($1,$2,$3,'admin') ON CONFLICT(email) DO NOTHING RETURNING id`, [name,email,hash]);
      if (!created.rows.length) throw new Error('Ese correo ya está registrado. No se modificó ninguna cuenta.');
      await tx.query("INSERT INTO account_acceptances(user_id,version) VALUES($1,'cuenta-v4')", [created.rows[0].id]);
      for (const policy of policies) {
        await tx.query('INSERT INTO policy_acceptances(user_id,policy_id) VALUES($1,$2)', [created.rows[0].id,policy.id]);
      }
    });
  } finally {
    await db.close();
  }
  stdout.write('Cuenta administradora creada. Iniciá sesión en RemateCR con el correo indicado.\n');
}

main().catch((error) => {
  stdout.write(`No se creó la cuenta administradora: ${error.message}\n`);
  process.exitCode = 1;
});
