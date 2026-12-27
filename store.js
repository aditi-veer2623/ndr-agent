import fs from 'fs'; import pg from 'pg';
const db = process.env.DATABASE_URL && new pg.Pool({connectionString:process.env.DATABASE_URL});
export let S = {convs:{}};
if (db) { await db.query('create table if not exists state(id int primary key, v jsonb)');
  const r = await db.query('select v from state where id=1'); if (r.rows[0]) S = r.rows[0].v; }
else if (fs.existsSync('data.json')) S = JSON.parse(fs.readFileSync('data.json'));
let q = Promise.resolve();
export const save = () => q = q.then(() => db
  ? db.query('insert into state values(1,$1) on conflict(id) do update set v=$1',[JSON.stringify(S)])
  : fs.promises.writeFile('data.json', JSON.stringify(S))).catch(e=>console.error('save failed',e.message));
