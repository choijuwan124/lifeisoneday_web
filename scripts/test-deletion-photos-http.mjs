// Destructive failure injection runs ONLY against an explicitly selected disposable MySQL/app.
// Required: FINAL_TEST_ISOLATED=1, FINAL_TEST_PORT, MYSQL_TEST_DATABASE=liod_final_*,
// MYSQL_TEST_SOCKET or MYSQL_TEST_CONFIG, FINAL_TEST_UPLOAD_DIR. Optional: MYSQL_BIN.
import assert from 'node:assert/strict';
import {before, test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {join, resolve} from 'node:path';

assert.equal(process.env.FINAL_TEST_ISOLATED,'1');
const port=Number(process.env.FINAL_TEST_PORT);
assert(Number.isInteger(port)&&port>0&&port<=65535);
const database=process.env.MYSQL_TEST_DATABASE;
assert.match(database??'',/^liod_final_[a-zA-Z0-9_]+$/);
assert.ok(process.env.FINAL_TEST_UPLOAD_DIR);
const uploads=resolve(process.env.FINAL_TEST_UPLOAD_DIR);
const socket=process.env.MYSQL_TEST_SOCKET, config=process.env.MYSQL_TEST_CONFIG;
assert.notEqual(Boolean(socket),Boolean(config),'Select one isolated MySQL connection');
const mysql=[...(config?[`--defaults-extra-file=${resolve(config)}`]:['--no-defaults','--protocol=SOCKET',`--socket=${socket}`,'-u','root']),
  '--batch','--skip-column-names',database];
const sql=query=>execFileSync(process.env.MYSQL_BIN??'mysql',mysql,{input:query,encoding:'utf8',timeout:20000}).trim();
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC','base64');
const base=`http://127.0.0.1:${port}`;
function client() {
  let cookie;
  return async (method,path,body,expected=200)=>{
    const headers={Accept:'application/json'};if(cookie)headers.Cookie=cookie;
    if(body!==undefined&&!(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body);}
    const response=await fetch(base+path,{method,headers,body,signal:AbortSignal.timeout(20000)});
    const session=response.headers.getSetCookie().find(v=>v.startsWith('JSESSIONID='));if(session)cookie=session.split(';')[0];
    const data=await response.json();
    const allowed=Array.isArray(expected)?expected:[expected];
    assert(allowed.includes(response.status),`${method} ${path}: ${response.status} ${data.message}`);
    return {status:response.status,data:data.data};
  };
}
async function account() {
  const call=client(), username='final-'+randomUUID(), password=randomUUID();
  await call('POST','/api/auth/signup',{username,password,nickname:'검증 계정'},201);
  await call('POST','/api/auth/login',{username,password});
  return {call,username,id:(await call('GET','/api/auth/me')).data.id};
}
function form() {const body=new FormData();body.append('file',new Blob([png],{type:'image/png'}),'test.png');return body;}
const files=()=>readdirSync(uploads).filter(v=>!v.startsWith('.')).sort();
let owner,friend,outsider;
before(async()=>{owner=await account();friend=await account();outsider=await account();});
async function group() {
  const id=(await owner.call('POST','/api/groups',{name:'Disposable deletion'},201)).data.id;
  await owner.call('POST',`/api/groups/${id}/members`,{username:friend.username},201);
  return id;
}
async function diary(groupId,author=owner) {
  const id=(await author.call('POST',`/api/groups/${groupId}/diaries`,{title:'사진 기록',content:'보존 검사'},201)).data.id;
  const path=`/api/groups/${groupId}/diaries/${id}`;
  await author.call('PUT',path+'/photo',form());
  await friend.call('PUT',path+'/likes/me');
  await friend.call('POST',path+'/comments',{content:'남길 댓글'},201);
  const key=sql(`SELECT storage_key FROM diary_photos WHERE diary_id=${id}`);
  assert(readFileSync(join(uploads,key)).equals(png));
  return {id,groupId,path,key};
}
function remains(d) {
  for(const table of ['diaries','diary_photos','diary_likes','diary_comments']) {
    assert.equal(sql(`SELECT COUNT(*) FROM ${table} WHERE ${table==='diaries'?'id':'diary_id'}=${d.id}`),'1',table);
  }
  assert(readFileSync(join(uploads,d.key)).equals(png));
}
function gone(d) {
  for(const table of ['diaries','diary_photos','diary_likes','diary_comments']) {
    assert.equal(sql(`SELECT COUNT(*) FROM ${table} WHERE ${table==='diaries'?'id':'diary_id'}=${d.id}`),'0',table);
  }
  assert.equal(existsSync(join(uploads,d.key)),false);
}

test('authorized diary deletion removes its photo and children and preserves other diaries',async()=>{
  const g=await group(),target=await diary(g),other=await diary(g);
  await client()('DELETE',target.path,undefined,401);
  await friend.call('DELETE',target.path,undefined,403);
  await outsider.call('DELETE',target.path,undefined,404);
  remains(target);
  await owner.call('DELETE',target.path);
  gone(target);remains(other);
  assert.equal(sql(`SELECT COUNT(*) FROM users WHERE id IN (${owner.id},${friend.id})`),'2');
});

test('owner group deletion cleans all authors photos and preserves another group',async()=>{
  const g=await group(),mine=await diary(g),theirs=await diary(g,friend),other=await diary(await group());
  await friend.call('DELETE',`/api/groups/${g}`,undefined,403);
  await outsider.call('DELETE',`/api/groups/${g}`,undefined,404);
  remains(mine);remains(theirs);
  await owner.call('DELETE',`/api/groups/${g}`);
  gone(mine);gone(theirs);remains(other);
  assert.equal(sql(`SELECT COUNT(*) FROM diary_group_members WHERE group_id=${g}`),'0');
  assert.equal(sql(`SELECT COUNT(*) FROM users WHERE id IN (${owner.id},${friend.id})`),'2');
});

test('diary delete SQL failure rolls back metadata and preserves photo bytes',async()=>{
  const d=await diary(await group());const trigger='test_diary_delete_'+randomUUID().replaceAll('-','');
  try {
    sql(`CREATE TRIGGER ${trigger} BEFORE DELETE ON diaries FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='isolated delete failure'`);
    await owner.call('DELETE',d.path,undefined,500);remains(d);
  } finally {sql(`DROP TRIGGER IF EXISTS ${trigger}`);}
  await owner.call('DELETE',d.path);gone(d);
});

test('late group delete failure restores cascaded rows and all original files',async()=>{
  const g=await group(),a=await diary(g),b=await diary(g,friend);const trigger='test_group_delete_'+randomUUID().replaceAll('-','');
  try {
    sql(`CREATE TRIGGER ${trigger} BEFORE DELETE ON diary_groups FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='isolated late group failure'`);
    await owner.call('DELETE',`/api/groups/${g}`,undefined,500);
    remains(a);remains(b);
    assert.equal(sql(`SELECT COUNT(*) FROM diary_group_members WHERE group_id=${g}`),'2');
  } finally {sql(`DROP TRIGGER IF EXISTS ${trigger}`);}
  await owner.call('DELETE',`/api/groups/${g}`);gone(a);gone(b);
});

test('leaving a group preserves diary photo like and comment while removing access',async()=>{
  const g=await group(),d=await diary(g,friend);
  await friend.call('DELETE',`/api/groups/${g}/members/me`);
  await friend.call('GET',d.path+'/photo',undefined,404);
  await friend.call('DELETE',d.path,undefined,404);
  remains(d);
  await owner.call('GET',d.path+'/photo');
  await owner.call('DELETE',`/api/groups/${g}`);gone(d);
});

test('concurrent replacement and diary deletion leave no orphan files',async()=>{
  for(let n=0;n<6;n++) {
    const d=await diary(await group()),before=files().filter(v=>v!==d.key);
    await Promise.all([owner.call('PUT',d.path+'/photo',form(),[200,404]),owner.call('DELETE',d.path)]);
    gone(d);assert.deepEqual(files(),before);
  }
});

test('concurrent replacement and group deletion use compatible locks',async()=>{
  for(let n=0;n<6;n++) {
    const g=await group(),d=await diary(g),before=files().filter(v=>v!==d.key);
    await Promise.all([owner.call('PUT',d.path+'/photo',form(),[200,404]),owner.call('DELETE',`/api/groups/${g}`)]);
    gone(d);assert.deepEqual(files(),before);
  }
});
