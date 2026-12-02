// Confere se o banco da Lida está de pé e se papéis, donos e rede estão certos (ADR-002).
// Qualquer item errado: mensagem "FALHA" e código de saída 1.
import 'dotenv/config';
import pg from 'pg';

const url = process.env.DATABASE_URL ?? 'postgresql://lida_app:lida_app_dev_local@localhost:5434/lida_dev';
const PAPEIS = { lida_dono: true, lida_app: true, lida_auth: false }; // nome -> deve ter login
const BANCOS = ['lida_dev', 'lida_test'];
const DONO = 'lida_dono';

const falhas = [];
const conferir = (ok, mensagem) => { if (!ok) falhas.push(mensagem); };

const comBanco = async (banco, fn) => {
  const destino = new URL(url);
  if (banco) destino.pathname = `/${banco}`;
  const c = new pg.Client({ connectionString: destino.href });
  try {
    await c.connect();
    return await fn(c);
  } finally {
    await c.end().catch(() => {});
  }
};

try {
  await comBanco(null, async (c) => {
    const v = await c.query('show server_version');
    const u = await c.query('select current_user as nome');
    console.log(`PostgreSQL ${v.rows[0].server_version} · conectado como ${u.rows[0].nome}`);
    conferir(u.rows[0].nome === 'lida_app', `DATABASE_URL deve usar lida_app, mas usa ${u.rows[0].nome}. Confira o .env.`);

    const papeis = await c.query(
      'select rolname, rolsuper, rolbypassrls, rolcanlogin, rolcreaterole, rolcreatedb, rolreplication from pg_roles where rolname = any($1)',
      [Object.keys(PAPEIS)],
    );
    for (const [nome, deveLogar] of Object.entries(PAPEIS)) {
      const p = papeis.rows.find((r) => r.rolname === nome);
      if (!p) {
        falhas.push(`Papel ${nome} não existe. Pare o banco e rode "npm run db" de novo.`);
        continue;
      }
      console.log(`Papel ${nome} · superusuário: ${p.rolsuper} · ignora RLS: ${p.rolbypassrls} · login: ${p.rolcanlogin} · cria papel: ${p.rolcreaterole} · cria banco: ${p.rolcreatedb} · replicação: ${p.rolreplication}`);
      conferir(!p.rolreplication, `${nome} não pode ter REPLICATION.`);
      conferir(!p.rolsuper, `${nome} não pode ser superusuário.`);
      conferir(!p.rolbypassrls, `${nome} não pode ter BYPASSRLS.`);
      conferir(!p.rolcreaterole, `${nome} não pode ter CREATEROLE.`);
      conferir(!p.rolcreatedb, `${nome} não pode ter CREATEDB.`);
      conferir(p.rolcanlogin === deveLogar, `${nome} ${deveLogar ? 'precisa ter LOGIN' : 'não pode ter LOGIN'}.`);
    }

    // Nenhum dos três é membro de papel algum (lida, lida_*, pg_*...): quem for herda ou assume os poderes dele.
    const filiacoes = await c.query(
      `select m.rolname as membro, p.rolname as papel
         from pg_auth_members am
         join pg_roles m on m.oid = am.member
         join pg_roles p on p.oid = am.roleid
        where m.rolname = any($1)
        order by m.rolname, p.rolname`,
      [Object.keys(PAPEIS)],
    );
    console.log(`Filiações dos três papéis: ${filiacoes.rowCount === 0 ? 'nenhuma' : filiacoes.rowCount}`);
    for (const f of filiacoes.rows) {
      falhas.push(`${f.membro} não pode ser membro de ${f.papel}. Pare o banco e rode "npm run db" de novo (a subida remove a filiação).`);
    }

    const donos = await c.query(
      'select datname, pg_get_userbyid(datdba) as dono from pg_database where datname = any($1)',
      [BANCOS],
    );
    for (const b of BANCOS) {
      const dono = donos.rows.find((r) => r.datname === b)?.dono;
      console.log(`Banco ${b} · dono: ${dono ?? '(não existe)'}`);
      conferir(dono === DONO, `Dono do banco ${b} deve ser ${DONO}, mas é ${dono ?? '(banco não existe)'}.`);
    }

    const l = await c.query('show listen_addresses');
    const escuta = l.rows[0].listen_addresses;
    console.log(`listen_addresses = ${escuta}`);
    conferir(escuta === 'localhost', `listen_addresses deve ser "localhost", mas é "${escuta}".`);
  });

  for (const b of BANCOS) {
    await comBanco(b, async (c) => {
      const r = await c.query("select pg_get_userbyid(nspowner) as dono from pg_namespace where nspname = 'public'");
      const dono = r.rows[0]?.dono;
      console.log(`Schema public de ${b} · dono: ${dono}`);
      conferir(dono === DONO, `Dono do schema public em ${b} deve ser ${DONO}, mas é ${dono}.`);
    });
  }
} catch (e) {
  falhas.push(`Não consegui conferir o banco. O "npm run db" está aberto em outro terminal? ${e.message || e.code}`);
}

if (falhas.length) {
  for (const f of falhas) console.error(`FALHA · ${f}`);
  process.exitCode = 1;
} else {
  console.log('OK · papéis, donos e rede conferidos.');
}
