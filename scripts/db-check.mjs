// Confere se o banco da Lida está de pé e se papéis, donos e rede estão certos (ADR-002).
// Qualquer item errado: mensagem "FALHA" e código de saída 1.
import 'dotenv/config';
import pg from 'pg';
import { FUNCOES_AUTH, SQL_HASH } from './funcoes-auth.mjs';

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

    // Configuração fixada por papel ou banco vale para toda sessão nova: um app.organizacao_id plantado
    // faria o lida_app nascer com o escopo de um tenant. O projeto não usa nenhuma, então não há exceção.
    const ajustes = await c.query(
      `select coalesce(r.rolname, '(todos os papéis)') as papel, coalesce(d.datname, '(todos os bancos)') as banco,
              array(select split_part(x, '=', 1) from unnest(s.setconfig) as x) as nomes
         from pg_db_role_setting s
         left join pg_roles r on r.oid = s.setrole
         left join pg_database d on d.oid = s.setdatabase
        where (s.setrole = 0 and s.setdatabase = 0) or r.rolname = any($1) or d.datname = any($2)
        order by 1, 2`,
      [Object.keys(PAPEIS), BANCOS],
    );
    console.log(`Configurações por papel ou banco (pg_db_role_setting): ${ajustes.rowCount === 0 ? 'nenhuma' : ajustes.rowCount}`);
    for (const a of ajustes.rows) {
      falhas.push(`Configuração fixada para papel ${a.papel} no banco ${a.banco}: ${a.nomes.join(', ')}. Como administrador, desfaça com ALTER ROLE ... [IN DATABASE ...] RESET ou ALTER DATABASE ... RESET.`);
    }

    // O1: ninguém é membro dos três papéis (quem for assume os poderes deles).
    const membros = await c.query(
      `select p.rolname as papel, m.rolname as membro from pg_auth_members am
         join pg_roles p on p.oid = am.roleid join pg_roles m on m.oid = am.member
        where p.rolname = any($1) order by 1, 2`,
      [Object.keys(PAPEIS)],
    );
    console.log(`Membros dos três papéis: ${membros.rowCount === 0 ? 'nenhum' : membros.rowCount}`);
    for (const m of membros.rows) falhas.push(`${m.membro} não pode ser membro de ${m.papel}.`);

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

      // N4 (OT-005): a fila não tem organizacao_id e guarda destino; a RLS vale até para o dono. Migração que
      // tira o FORCE e para no meio deixaria a fila aberta. Banco ainda não migrado não tem a tabela.
      const fila = (await c.query(
        `select to_regclass('public.sis_usuarios') is not null as migrado, c.relrowsecurity as ligada, c.relforcerowsecurity as forcada
           from (select 1) x left join pg_class c on c.oid = to_regclass('public.sis_fila_email')`,
      )).rows[0];
      if (fila.migrado) {
        console.log(`RLS de sis_fila_email em ${b} · ligada: ${fila.ligada} · forçada: ${fila.forcada}`);
        conferir(fila.ligada === true && fila.forcada === true,
          `${b}: sis_fila_email precisa de RLS ligada e forçada (ligada: ${fila.ligada}, forçada: ${fila.forcada}). Como lida_dono: ALTER TABLE public.sis_fila_email ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY.`);
      }

      // Sessão nova não pode nascer com escopo, venha de onde vier (papel, banco, postgresql.conf, URL).
      const e = await c.query("select current_setting('app.organizacao_id', true) as org, current_setting('app.usuario_id', true) as usuario");
      conferir(!e.rows[0].org && !e.rows[0].usuario, `Sessão nova em ${b} já nasce com app.organizacao_id ou app.usuario_id preenchido.`);

      // Toda SECURITY DEFINER fora dos schemas do sistema (o lida_dono pode criar schema): do lida_auth, search_path fixo (ADR-002) e sem EXECUTE para PUBLIC.
      const funcoes = await c.query(
        `select p.oid::regprocedure::text as nome, pg_get_userbyid(p.proowner) as dono,
                coalesce('search_path=public, pg_temp' = any(p.proconfig), false) as caminho_fixo,
                exists(select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                        where a.grantee = 0 and a.privilege_type = 'EXECUTE') as publica
           from pg_proc p
          where p.pronamespace not in ('pg_catalog'::regnamespace, 'information_schema'::regnamespace) and p.prosecdef
          order by 1`,
      );
      console.log(`Funções SECURITY DEFINER em ${b}: ${funcoes.rowCount}`);
      for (const f of funcoes.rows) {
        conferir(f.dono === 'lida_auth', `${b}: ${f.nome} é SECURITY DEFINER e o dono é ${f.dono}, não lida_auth (npm run db:donos-auth).`);
        conferir(f.caminho_fixo, `${b}: ${f.nome} precisa de SET search_path = public, pg_temp.`);
        conferir(!f.publica, `${b}: ${f.nome} não pode ter EXECUTE para PUBLIC.`);
      }

      // A5 e A2: o que é do lida_auth está na lista, com o corpo revisado.
      const doAuth = await c.query(
        `select p.oid::regprocedure::text as nome, ${SQL_HASH} as hash,
                (select x.md5 from unnest($1::text[], $2::text[]) as x(assinatura, md5)
                  where to_regprocedure(x.assinatura) = p.oid) as esperado
           from pg_proc p where p.proowner = 'lida_auth'::regrole order by 1`,
        [FUNCOES_AUTH.map((f) => f.assinatura), FUNCOES_AUTH.map((f) => f.md5)],
      );
      for (const f of doAuth.rows) {
        conferir(f.esperado !== null, `${b}: ${f.nome} é do lida_auth e não está em funcoes-auth.mjs.`);
        conferir(f.esperado === null || f.hash === f.esperado, `${b}: o corpo de ${f.nome} não é o revisado.`);
      }
    });
  }
} catch (e) {
  falhas.push(`Não consegui conferir o banco. O "npm run db" está aberto em outro terminal? ${e.message || e.code}`);
}

if (falhas.length) {
  for (const f of falhas) console.error(`FALHA · ${f}`);
  process.exitCode = 1;
} else {
  console.log('OK · papéis, donos, configurações, funções e rede conferidos.');
}
