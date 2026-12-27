export default{async fetch(r,env,ctx){const allowedCountries=['US','AR'];const country=r.cf.country;const u=new URL(r.url);const origin=r.headers.get('Origin');const isAllowedOrigin=origin&&(origin==='https://minigeo.org'||origin==='http://minigeo.org'||origin.endsWith('.minigeo.org'));const cors={'Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization'};if(isAllowedOrigin){cors['Access-Control-Allow-Origin']=origin}
if(r.method==='OPTIONS')return new Response(null,{headers:cors});if(!allowedCountries.includes(country)){return new Response('Access denied from your location',{status:403,headers:{'Content-Type':'text/plain'}})}
try{if(u.pathname==='/api/game/sync'){const response=await handleGame(r,env,'sync');Object.entries(cors).forEach(([k,v])=>response.headers.set(k,v));return response} // sin contador en la base: se pide seguido y tiene su propio límite
const ip=r.headers.get('CF-Connecting-IP')||'unknown';const rateLimited=await checkRateLimit(ip,env);if(rateLimited){return res({error:'Rate limit'},429,cors)}
await updateRateLimit(ip,env);let response;const p=u.pathname;if(p==='/api/rooms')response=await handleRooms(r,env);else if(p==='/api/messages')response=await handleMsgs(r,env);else if(p==='/api/initialize-default-rooms')response=await initRooms(r,env);else if(p==='/api/users')response=await handleUsers(r,env);else if(p==='/api/join-room')response=await joinRoom(r,env);else if(p==='/api/leave-room')response=await leaveRoom(r,env);else if(p==='/api/moderate')response=await moderate(r,env);else if(p==='/api/admin-login')response=await adminLogin(r,env);else if(p==='/api/promote-user')response=await promoteUser(r,env);else if(p==='/api/demote-user')response=await demoteUser(r,env);else if(p==='/api/moderators')response=await getModerators(r,env);else if(p==='/api/check-orphans')response=await checkOrphans(r,env);else if(p==='/api/recover-rooms')response=await recoverRooms(r,env);else if(p.startsWith('/api/rooms/')&&r.method==='DELETE'){response=await delRoom(r,env,p.split('/')[3])}else if(p.startsWith('/api/game/'))response=await handleGame(r,env,p.slice(10));else if(p==='/api/vote')response=await handleVote(r,env);else if(p==='/api/cleanup')response=await handleCleanup(r,env);else if(p==='/api/archive')response=await handleArchive(r,env);else if(p==='/api/health'){response=res({status:'ok',ts:new Date().toISOString()})}else response=new Response('Not Found',{status:404});Object.entries(cors).forEach(([k,v])=>response.headers.set(k,v));return response}catch(e){console.error(e);return res({error:'Internal error'},500,cors)}}};function res(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json'}})}
async function checkRateLimit(ip,env){const now=Date.now();const result=await env.DB.prepare('SELECT count, reset_time FROM rate_limits WHERE ip = ?').bind(ip).first();if(result&&result.count>100&&now<result.reset_time){return!0}
return!1}
async function updateRateLimit(ip,env){const now=Date.now();const resetTime=now+(60*1000);try{const result=await env.DB.prepare('SELECT count, reset_time FROM rate_limits WHERE ip = ?').bind(ip).first();if(result){if(now<result.reset_time){await env.DB.prepare('UPDATE rate_limits SET count = count + 1 WHERE ip = ?').bind(ip).run()}else{await env.DB.prepare('UPDATE rate_limits SET count = 1, reset_time = ? WHERE ip = ?').bind(resetTime,ip).run()}}else{await env.DB.prepare('INSERT INTO rate_limits (ip, count, reset_time) VALUES (?, 1, ?)').bind(ip,resetTime).run()}}catch(e){console.error('Rate limit update error:',e)}}
/*
 * Acceso de administrador
 * Las claves se cargan en Cloudflare como secretos del Worker, nunca en este archivo:
 *   ADMIN_PASSWORD: contraseña del panel (12 caracteres o más)
 *   TOKEN_SECRET: texto al azar para firmar las sesiones (32 caracteres o más)
 * Si falta alguna, nadie puede entrar como administrador.
 * El rol sale solo de la sesión firmada, nunca de un id que venga en el pedido.
 */
const SESSION_MS = 24 * 60 * 60 * 1000;
function hasSecrets(env) {
  return (env.ADMIN_PASSWORD || '').length >= 12 && (env.TOKEN_SECRET || '').length >= 32;
}
async function hmacKey(env) {
  const raw = new TextEncoder().encode(env.TOKEN_SECRET);
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function genToken(userId, env) {
  const data = `${userId}:${Date.now()}`;
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), new TextEncoder().encode(data));
  return `${btoa(data)}.${btoa(String.fromCharCode(...new Uint8Array(sig)))}`;
}
async function verifyToken(token, env, maxAge = SESSION_MS) {
  if (!hasSecrets(env)) return null;
  try {
    const [data, sig] = token.split('.');
    const text = atob(data);
    const [userId, time] = text.split(':');
    const age = Date.now() - Number(time);
    if (!(age >= 0 && age <= maxAge)) return null;
    const bytes = Uint8Array.from(atob(sig), (c) => c.charCodeAt(0));
    const valid = await crypto.subtle.verify('HMAC', await hmacKey(env), bytes, new TextEncoder().encode(text));
    return valid ? userId : null;
  } catch {
    return null;
  }
}
async function getAuth(r, env) {
  const auth = r.headers.get('Authorization') || '';
  return auth.startsWith('Bearer ') ? verifyToken(auth.slice(7), env) : null;
}
// Devuelve la respuesta de rechazo, o null si quien pide es el administrador
async function denyUnlessAdmin(r, env) {
  return (await getAuth(r, env)) === 'admin' ? null : res({ error: 'Admin session required' }, 401);
}
async function adminLogin(r, env) {
  if (r.method !== 'POST') return res({ error: 'Method not allowed' }, 405);
  if (!hasSecrets(env)) return res({ error: 'Admin access not configured' }, 503);
  try {
    const { password } = await r.json();
    if (typeof password !== 'string' || !password) return res({ error: 'Password required' }, 400);
    // Se comparan las firmas y no los textos, para que el tiempo de respuesta no dé pistas
    const key = await hmacKey(env);
    const enc = new TextEncoder();
    const expected = await crypto.subtle.sign('HMAC', key, enc.encode(env.ADMIN_PASSWORD));
    if (!(await crypto.subtle.verify('HMAC', key, expected, enc.encode(password)))) {
      return res({ error: 'Invalid password' }, 403);
    }
    await ensureAdminInMods(env);
    return res({ success: true, token: await genToken('admin', env), message: 'Admin authenticated' });
  } catch {
    return res({ error: 'Auth failed' }, 500);
  }
}
async function ensureAdminInMods(env){try{const existing=await env.DB.prepare('SELECT user_id FROM moderators WHERE user_id = ?').bind('admin').first();if(!existing){await env.DB.prepare('INSERT OR IGNORE INTO moderators (user_id) VALUES (?)').bind('admin').run()}}catch(e){console.error('Failed to ensure admin in mods:',e)}}
async function initRooms(r,env){if(r.method!=='POST')return res({error:'Method not allowed'},405);try{const denied=await denyUnlessAdmin(r,env);if(denied)return denied;
const rooms=[{name:'global',displayName:'🌍 Global',createdBy:'System',createdAt:new Date().toISOString(),isPerm:!0},{name:'tech',displayName:'🗺️ Tech',createdBy:'System',createdAt:new Date().toISOString(),isPerm:!0},{name:'explore',displayName:'🧭 Explore',createdBy:'System',createdAt:new Date().toISOString(),isPerm:!0}];const statements=[];for(const room of rooms){statements.push(env.DB.prepare('INSERT OR REPLACE INTO rooms (name, display_name, created_by, created_at, is_permanent) VALUES (?, ?, ?, ?, ?)').bind(room.name,room.displayName,room.createdBy,room.createdAt,room.isPerm));statements.push(env.DB.prepare('INSERT OR REPLACE INTO room_meta (room_name, created, last_activity, message_count, is_permanent) VALUES (?, ?, ?, 0, ?)').bind(room.name,room.createdAt,room.createdAt,room.isPerm))}
await env.DB.batch(statements);await ensureAdminInMods(env);return res({success:!0,rooms})}catch(e){console.error('Init error:',e);return res({error:'Init failed'},500)}}
async function checkOrphans(r,env){const denied=await denyUnlessAdmin(r,env);if(denied)return denied;try{const orphanRooms=await env.DB.prepare(`
      SELECT rm.room_name, rm.last_activity, rm.message_count, rm.created
      FROM room_meta rm
      LEFT JOIN rooms r ON rm.room_name = r.name
      WHERE r.name IS NULL
    `).all();const orphans=orphanRooms.results.map(row=>({name:row.room_name,lastActivity:row.last_activity,messageCount:row.message_count,created:row.created}));return res({orphans})}catch(e){console.error('Check orphans error:',e);return res({error:'Check failed'},500)}}
async function recoverRooms(r,env){if(r.method!=='POST')return res({error:'Method not allowed'},405);try{const denied=await denyUnlessAdmin(r,env);if(denied)return denied;const{orphans}=await r.json();if(!orphans||!Array.isArray(orphans)){return res({error:'Invalid orphans data'},400)}
const statements=[];for(const orphan of orphans){statements.push(env.DB.prepare('INSERT OR IGNORE INTO rooms (name, display_name, created_by, created_at, is_orphan) VALUES (?, ?, ?, ?, ?)').bind(orphan.name,orphan.name.charAt(0).toUpperCase()+orphan.name.slice(1),'Recovered',orphan.created||new Date().toISOString(),!0))}
await env.DB.batch(statements);return res({success:!0,recovered:orphans.length})}catch(e){console.error('Recovery error:',e);return res({error:'Recovery failed'},500)}}
async function handleRooms(r,env){if(r.method==='GET'){try{const roomsResult=await env.DB.prepare(`
        SELECT r.*, 
               COUNT(CASE WHEN ru.last_seen > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 minutes') THEN 1 END) as user_count
        FROM rooms r
        LEFT JOIN room_users ru ON r.name = ru.room_name
        GROUP BY r.name
        ORDER BY r.created_at
      `).all();const rooms=roomsResult.results.map(row=>({name:row.name,displayName:row.display_name,createdBy:row.created_by,createdAt:row.created_at,userCount:row.user_count,isPerm:Boolean(row.is_permanent),isOrphan:Boolean(row.is_orphan)}));return res({rooms})}catch(e){console.error('Get rooms error:',e);return res({error:'Fetch failed'},500)}}
if(r.method==='POST'){try{const{roomName,createdBy}=await r.json();if(!roomName||!createdBy){return res({error:'Missing fields'},400)}
const clean=cleanRoom(roomName);if(!clean)return res({error:'Invalid name'},400);const existing=await env.DB.prepare('SELECT name FROM rooms WHERE name = ?').bind(clean).first();if(existing)return res({error:'Exists'},409);const now=new Date().toISOString();await env.DB.batch([env.DB.prepare('INSERT INTO rooms (name, display_name, created_by, created_at) VALUES (?, ?, ?, ?)').bind(clean,roomName.trim(),cleanTxt(createdBy),now),env.DB.prepare('INSERT INTO room_meta (room_name, created, last_activity, message_count) VALUES (?, ?, ?, 0)').bind(clean,now,now)]);return res({success:!0,roomName:clean,displayName:roomName.trim()})}catch(e){console.error('Create room error:',e);return res({error:'Create failed'},500)}}}
async function delRoom(r,env,roomName){try{const denied=await denyUnlessAdmin(r,env);if(denied)return denied;
const room=await env.DB.prepare('SELECT name, is_permanent FROM rooms WHERE name = ?').bind(roomName).first();if(!room)return res({error:'Not found'},404);
await env.DB.prepare('DELETE FROM rooms WHERE name = ?').bind(roomName).run();return res({success:!0})}catch(e){console.error('Delete room error:',e);return res({error:'Delete failed'},500)}}
async function handleMsgs(r,env){if(r.method==='GET'){try{const u=new URL(r.url);const room=u.searchParams.get('room');const since=u.searchParams.get('since');const limit=Math.min(parseInt(u.searchParams.get('limit'))||50,100);if(!room)return res({error:'Room required'},400);let query=`
  SELECT m.*, 
         CASE WHEN mod.user_id IS NOT NULL THEN 1 ELSE 0 END as is_mod,
         CASE WHEN m.user_id = 'admin' THEN 1 ELSE 0 END as is_admin,
         COALESCE(up_votes.vote_count, 0) as up_votes,
         COALESCE(down_votes.vote_count, 0) as down_votes,
         user_vote.vote_type as user_vote
  FROM messages m
  LEFT JOIN moderators mod ON m.user_id = mod.user_id
  LEFT JOIN (
    SELECT message_id, COUNT(*) as vote_count 
    FROM message_votes 
    WHERE vote_type = 'up' 
    GROUP BY message_id
  ) up_votes ON m.id = up_votes.message_id
  LEFT JOIN (
    SELECT message_id, COUNT(*) as vote_count 
    FROM message_votes 
    WHERE vote_type = 'down' 
    GROUP BY message_id
  ) down_votes ON m.id = down_votes.message_id
  LEFT JOIN message_votes user_vote ON m.id = user_vote.message_id AND user_vote.user_id = ?
  WHERE m.room_name = ?
`;const params=[u.searchParams.get('userId')||'',room];if(since){query+=' AND m.timestamp > ?';params.push(since)}
query+=' ORDER BY m.timestamp DESC LIMIT ?';params.push(limit);const result=await env.DB.prepare(query).bind(...params).all();const messages=result.results.reverse().map(row=>({id:row.id,userId:row.user_id,userName:row.user_name,message:row.message,timestamp:row.timestamp,roomName:row.room_name,isMod:Boolean(row.is_mod),isAdmin:Boolean(row.is_admin),karma:{up:parseInt(row.up_votes)||0,down:parseInt(row.down_votes)||0},userVote:row.user_vote||null}));return res({messages,hasMore:messages.length===limit})}catch(e){console.error('Get messages error:',e);return res({error:'Fetch failed'},500)}}
if(r.method==='POST'){try{const{roomName,userId,message,userName}=await r.json();if(!roomName||!userId||!message||!userName){return res({error:'Missing fields'},400)}
if(isReserved(userId)&&await getAuth(r,env)!=='admin')return res({error:'Reserved user'},403);const denied=await denyGameImpersonation(userId,r,env);if(denied)return denied;const cleanMsg=cleanMessage(message);if(!cleanMsg)return res({error:'Invalid message'},400);const mutedUser=await env.DB.prepare('SELECT until_time, reason FROM muted_users WHERE user_id = ? AND until_time > strftime(\'%Y-%m-%dT%H:%M:%fZ\', \'now\')').bind(userId).first();if(mutedUser){const remaining=Math.ceil((new Date(mutedUser.until_time)-new Date())/1000);return res({error:'Muted',until:mutedUser.until_time,remaining,reason:mutedUser.reason},403)}
const msgId=genId();const timestamp=new Date().toISOString();await env.DB.batch([env.DB.prepare('INSERT INTO messages (id, room_name, user_id, user_name, message, timestamp) VALUES (?, ?, ?, ?, ?, ?)').bind(msgId,roomName,cleanTxt(userId),cleanTxt(userName),cleanMsg,timestamp),env.DB.prepare('UPDATE room_meta SET last_activity = ?, message_count = message_count + 1 WHERE room_name = ?').bind(timestamp,roomName),env.DB.prepare('INSERT OR REPLACE INTO users (user_id, last_seen) VALUES (?, ?)').bind(userId,timestamp)]);await env.DB.prepare(`
        DELETE FROM messages 
        WHERE room_name = ? 
        AND id NOT IN (
          SELECT id FROM messages 
          WHERE room_name = ? 
          ORDER BY timestamp DESC 
          LIMIT 200
        )
      `).bind(roomName,roomName).run();return res({success:!0,messageId:msgId,timestamp})}catch(e){console.error('Send message error:',e);return res({error:'Send failed'},500)}}}
async function handleUsers(r,env){if(r.method==='GET'){try{const u=new URL(r.url);const userId=u.searchParams.get('userId');if(!userId)return res({error:'User ID required'},400);let user=await env.DB.prepare('SELECT * FROM users WHERE user_id = ?').bind(userId).first();if(!user){user={user_id:userId,name:`User${userId.slice(-4)}`,label:'New',joined_at:new Date().toISOString(),last_seen:new Date().toISOString()}}
const userResponse={id:user.user_id,name:user.name,label:user.label,joinedAt:user.joined_at,lastSeen:user.last_seen,isMod:await checkUserMod(userId,env),isAdmin:await isAdmin(userId,env)};return res({user:userResponse})}catch(e){console.error('Get user error:',e);return res({error:'Fetch failed'},500)}}
if(r.method==='PUT'){try{const{userId,name,label}=await r.json();if(!userId)return res({error:'User ID required'},400);if(isReserved(userId)&&await getAuth(r,env)!=='admin')return res({error:'Reserved user'},403);const denied=await denyGameImpersonation(userId,r,env);if(denied)return denied;const cleanName=cleanTxt(name);const cleanLabel=cleanTxt(label);if(!cleanName)return res({error:'Valid name required'},400);const now=new Date().toISOString();await env.DB.prepare(`
        INSERT OR REPLACE INTO users 
        (user_id, name, label, joined_at, last_updated, last_seen) 
        VALUES (?, ?, ?, COALESCE((SELECT joined_at FROM users WHERE user_id = ?), ?), ?, ?)
      `).bind(userId,cleanName,cleanLabel||'User',userId,now,now,now).run();const user={id:userId,name:cleanName,label:cleanLabel||'User',lastUpdated:now,lastSeen:now,isMod:await checkUserMod(userId,env),isAdmin:await isAdmin(userId,env)};return res({success:!0,user})}catch(e){console.error('Update user error:',e);return res({error:'Update failed'},500)}}}
async function joinRoom(r,env){try{const{userId,roomName,userName}=await r.json();const denied=await denyGameImpersonation(userId,r,env);if(denied)return denied;if(!userId||!roomName||!userName){return res({error:'Missing fields'},400)}
const now=new Date().toISOString();await env.DB.batch([env.DB.prepare(`
        INSERT OR REPLACE INTO room_users 
        (room_name, user_id, user_name, joined_at, last_seen) 
        VALUES (?, ?, ?, COALESCE((SELECT joined_at FROM room_users WHERE room_name = ? AND user_id = ?), ?), ?)
      `).bind(roomName,cleanTxt(userId),cleanTxt(userName),roomName,userId,now,now),env.DB.prepare('INSERT OR REPLACE INTO user_active_rooms (user_id, room_name) VALUES (?, ?)').bind(userId,roomName)]);await env.DB.prepare(`
      DELETE FROM room_users 
      WHERE last_seen < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 minutes')
    `).run();return res({success:!0})}catch(e){console.error('Join room error:',e);return res({error:'Join failed'},500)}}
async function leaveRoom(r,env){try{const{userId,roomName}=await r.json();const denied=await denyGameImpersonation(userId,r,env);if(denied)return denied;if(!userId||!roomName){return res({error:'Missing fields'},400)}
await env.DB.batch([env.DB.prepare('DELETE FROM room_users WHERE room_name = ? AND user_id = ?').bind(roomName,userId),env.DB.prepare('DELETE FROM user_active_rooms WHERE user_id = ? AND room_name = ?').bind(userId,roomName)]);return res({success:!0})}catch(e){console.error('Leave room error:',e);return res({error:'Leave failed'},500)}}
async function moderate(r,env){try{const denied=await denyUnlessAdmin(r,env);if(denied)return denied;const{action,userId,duration,roomName}=await r.json();
if(action==='mute'){if(!userId||!duration)return res({error:'Missing fields'},400);const until=new Date(Date.now()+duration*60*1000);await env.DB.prepare('INSERT OR REPLACE INTO muted_users (user_id, until_time, reason, muted_by) VALUES (?, ?, ?, ?)').bind(userId,until.toISOString(),'Muted by moderator','admin').run();return res({success:!0,until:until.toISOString()})}
if(action==='kick'){if(!userId||!roomName)return res({error:'Missing fields'},400);await env.DB.prepare('DELETE FROM room_users WHERE room_name = ? AND user_id = ?').bind(roomName,userId).run();return res({success:!0})}
return res({error:'Invalid action'},400)}catch(e){console.error('Moderate error:',e);return res({error:'Moderate failed'},500)}}
async function promoteUser(r,env){if(r.method!=='POST')return res({error:'Method not allowed'},405);try{const denied=await denyUnlessAdmin(r,env);if(denied)return denied;const{userId}=await r.json();
if(!userId)return res({error:'User ID required'},400);await env.DB.prepare('INSERT OR IGNORE INTO moderators (user_id) VALUES (?)').bind(userId).run();return res({success:!0,message:'User promoted to moderator'})}catch(e){console.error('Promote error:',e);return res({error:'Promotion failed'},500)}}
async function demoteUser(r,env){if(r.method!=='POST')return res({error:'Method not allowed'},405);try{const denied=await denyUnlessAdmin(r,env);if(denied)return denied;const{userId}=await r.json();
if(!userId)return res({error:'User ID required'},400);if(userId==='admin')return res({error:'Cannot demote admin'},400);await env.DB.prepare('DELETE FROM moderators WHERE user_id = ?').bind(userId).run();return res({success:!0,message:'User demoted'})}catch(e){console.error('Demote error:',e);return res({error:'Demotion failed'},500)}}
async function getModerators(r,env){const denied=await denyUnlessAdmin(r,env);if(denied)return denied;try{const result=await env.DB.prepare('SELECT user_id FROM moderators').all();const moderators=result.results.map(row=>row.user_id);return res({moderators})}catch(e){console.error('Get moderators error:',e);return res({error:'Failed to get moderators'},500)}}
async function isMod(userId,env){if(!userId)return!1;try{const result=await env.DB.prepare('SELECT user_id FROM moderators WHERE user_id = ?').bind(userId).first();return!!result}catch(e){return!1}}
async function isAdmin(userId,env){return userId==='admin'}
async function checkUserMod(userId,env){return await isMod(userId,env)}
// 'admin' queda reservado, también con espacios o signos que cleanTxt quitaría
function isReserved(userId){return typeof userId!=='string'||cleanTxt(userId).trim().toLowerCase()==='admin'}
function genId(){return Date.now().toString(36)+Math.random().toString(36).substr(2,9)}
function cleanTxt(txt){if(typeof txt!=='string')return'';return txt.trim().substring(0,50).replace(/[<>&"']/g,'')}
function cleanMessage(msg){if(typeof msg!=='string')return'';const cleaned=msg.trim().substring(0,1000);return cleaned.length===0?'':cleaned.replace(/[<>&"']/g,'')}
function cleanRoom(name){if(typeof name!=='string')return'';return name.trim().toLowerCase().replace(/[^a-z0-9-_\s]/g,'').substring(0,30).replace(/\s+/g,'-')}
async function handleVote(r,env){if(r.method!=='POST')return res({error:'Method not allowed'},405);try{const{messageId,roomName,vote,userId}=await r.json();const denied=await denyGameImpersonation(userId,r,env);if(denied)return denied;if(!messageId||!roomName||!vote||!userId){return res({error:'Missing fields'},400)}
if(!['up','down'].includes(vote)){return res({error:'Invalid vote type'},400)}
const message=await env.DB.prepare('SELECT id FROM messages WHERE id = ? AND room_name = ?').bind(messageId,roomName).first();if(!message)return res({error:'Message not found'},404);const existingVote=await env.DB.prepare('SELECT vote_type FROM message_votes WHERE message_id = ? AND user_id = ?').bind(messageId,userId).first();if(existingVote){if(existingVote.vote_type===vote){await env.DB.prepare('DELETE FROM message_votes WHERE message_id = ? AND user_id = ?').bind(messageId,userId).run()}else{await env.DB.prepare('UPDATE message_votes SET vote_type = ? WHERE message_id = ? AND user_id = ?').bind(vote,messageId,userId).run()}}else{await env.DB.prepare('INSERT INTO message_votes (message_id, user_id, vote_type) VALUES (?, ?, ?)').bind(messageId,userId,vote).run()}
const voteResults=await env.DB.prepare(`
      SELECT 
        COALESCE(SUM(CASE WHEN vote_type = 'up' THEN 1 ELSE 0 END), 0) as up_count,
        COALESCE(SUM(CASE WHEN vote_type = 'down' THEN 1 ELSE 0 END), 0) as down_count
      FROM message_votes 
      WHERE message_id = ?
    `).bind(messageId).first();const userVote=await env.DB.prepare('SELECT vote_type FROM message_votes WHERE message_id = ? AND user_id = ?').bind(messageId,userId).first();return res({success:!0,karma:{up:voteResults.up_count,down:voteResults.down_count},userVote:userVote?userVote.vote_type:null})}catch(e){console.error('Vote error:',e);return res({error:'Vote failed'},500)}}
async function handleCleanup(r,env){if(r.method!=='POST')return res({error:'Method not allowed'},405);try{const denied=await denyUnlessAdmin(r,env);if(denied)return denied;
const rooms=await env.DB.prepare('SELECT name FROM rooms').all();let totalArchived=0;for(const room of rooms.results){const messages=await env.DB.prepare('SELECT * FROM messages WHERE room_name = ? ORDER BY timestamp').bind(room.name).all();if(messages.results.length>0){const archiveKey=`cleanup_${room.name}_${Date.now()}`;const startDate=messages.results[0].timestamp;const endDate=messages.results[messages.results.length-1].timestamp;await env.DB.prepare(`
          INSERT INTO message_archives 
          (archive_key, room_name, message_count, date_range_start, date_range_end, messages_json) 
          VALUES (?, ?, ?, ?, ?, ?)
        `).bind(archiveKey,room.name,messages.results.length,startDate,endDate,JSON.stringify(messages.results)).run();totalArchived+=messages.results.length}}
await env.DB.batch([env.DB.prepare('DELETE FROM message_votes'),env.DB.prepare('DELETE FROM messages'),env.DB.prepare('UPDATE room_meta SET message_count = 0, last_activity = datetime(\'now\')')]);return res({success:!0,message:`Archived ${totalArchived} messages and cleaned all rooms`})}catch(e){console.error('Cleanup error:',e);return res({error:'Cleanup failed'},500)}}
async function handleArchive(r,env){if(r.method!=='GET')return res({error:'Method not allowed'},405);try{const u=new URL(r.url);const roomName=u.searchParams.get('room');const archiveId=u.searchParams.get('id');if(!roomName)return res({error:'Room parameter required'},400);if(archiveId){const archive=await env.DB.prepare('SELECT * FROM message_archives WHERE archive_key = ? AND room_name = ?').bind(archiveId,roomName).first();if(!archive)return res({error:'Archive not found'},404);return res({archive:{key:archive.archive_key,roomName:archive.room_name,archivedAt:archive.archived_at,messageCount:archive.message_count,dateRange:{start:archive.date_range_start,end:archive.date_range_end},messages:JSON.parse(archive.messages_json)}})}else{const archives=await env.DB.prepare('SELECT archive_key, archived_at, message_count, date_range_start, date_range_end FROM message_archives WHERE room_name = ? ORDER BY archived_at DESC').bind(roomName).all();const archiveList=archives.results.map(row=>({key:row.archive_key,archivedAt:row.archived_at,messageCount:row.message_count,dateRange:{start:row.date_range_start,end:row.date_range_end}}));return res({archives:archiveList})}}catch(e){console.error('Archive error:',e);return res({error:'Archive failed'},500)}}

/*
 * Chat y grupos de Quantum Frontier (rutas /api/game/...)
 * Global es la sala "global" del chat, y cada sistema solar tiene su sala local (qf-helios, qf-nyx, qf-lyra...).
 * Los grupos son privados: se guardan en tablas aparte y solo los leen sus miembros.
 * Cada jugador recibe una sesión firmada con TOKEN_SECRET: nadie puede escribir ni aceptar invitaciones por otro.
 * Las tablas se crean solas la primera vez.
 */
const GAME_ROOMS = {
  helios: '🚀 Helios',
  nyx: '🚀 Nyx',
  lyra: '🚀 Lyra',
  vesper: '🚀 Vesper',
  keth: '🚀 Keth',
  vharok: '🚀 Vharok'
};
const GAME_SESSION_MS = 90 * 24 * 60 * 60 * 1000;
const GROUP_MAX = 6;
const INVITE_MS = 5 * 60 * 1000;
const ONLINE_MS = 45 * 1000; // sin señales durante este tiempo figura como desconectado
const GROUP_AWAY_MS = 2 * 60 * 60 * 1000; // después de este tiempo sale del grupo
const GAME_SYNCS_PER_MINUTE = 60;
let gameReady = null;
const gameSyncs = new Map(); // usuario -> pedidos del último minuto

const isGameUser = (userId) => typeof userId === 'string' && /^\s*qf_/i.test(cleanTxt(userId));
// Los ids del juego solo los puede usar quien tiene su sesión, también en las rutas comunes del chat
async function denyGameImpersonation(userId, r, env) {
  if (!isGameUser(userId)) return null;
  return (await getGameUser(r, env)) === userId ? null : res({ error: 'Game session required' }, 401);
}
async function getGameUser(r, env) {
  const auth = r.headers.get('Authorization') || '';
  const userId = auth.startsWith('Bearer ') ? await verifyToken(auth.slice(7), env, GAME_SESSION_MS) : null;
  return userId?.startsWith('qf_') ? userId : null;
}
function prepareGame(env) {
  gameReady ??= createGameTables(env).catch((e) => {
    gameReady = null; // se reintenta en el próximo pedido
    throw e;
  });
  return gameReady;
}
async function createGameTables(env) {
  const now = new Date().toISOString();
  await env.DB.batch(
    [
      `CREATE TABLE IF NOT EXISTS qf_players (user_id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE, system TEXT NOT NULL,
        seen INTEGER NOT NULL, group_id TEXT)`,
      'CREATE INDEX IF NOT EXISTS qf_players_group ON qf_players (group_id)',
      'CREATE INDEX IF NOT EXISTS qf_players_name ON qf_players (name)',
      'CREATE INDEX IF NOT EXISTS qf_players_seen ON qf_players (seen)',
      `CREATE TABLE IF NOT EXISTS qf_invites (to_id TEXT NOT NULL, from_id TEXT NOT NULL, group_id TEXT NOT NULL, created INTEGER NOT NULL,
        PRIMARY KEY (to_id, group_id))`,
      `CREATE TABLE IF NOT EXISTS qf_group_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT NOT NULL, user_id TEXT NOT NULL,
        user_name TEXT NOT NULL, message TEXT NOT NULL, created INTEGER NOT NULL)`,
      'CREATE INDEX IF NOT EXISTS qf_group_messages_group ON qf_group_messages (group_id, id)',
      // Sin este índice cada consulta de mensajes recorre la tabla entera, y el plan gratis cuenta filas leídas
      'CREATE INDEX IF NOT EXISTS messages_room_time ON messages (room_name, timestamp)'
    ].map((sql) => env.DB.prepare(sql))
  );
  // Sala multijugador en la que está cada uno. Falla si la columna ya existe, que es lo normal
  try {
    await env.DB.prepare('ALTER TABLE qf_players ADD COLUMN room INTEGER NOT NULL DEFAULT 0').run();
  } catch (e) {
    if (!/duplicate column/i.test(String(e))) throw e;
  }
  const rooms = [['global', '🌍 Global'], ...Object.entries(GAME_ROOMS).map(([id, name]) => [`qf-${id}`, name])];
  await env.DB.batch(
    rooms.flatMap(([name, title]) => [
      env.DB.prepare(
        'INSERT OR IGNORE INTO rooms (name, display_name, created_by, created_at, is_permanent) VALUES (?, ?, ?, ?, ?)'
      ).bind(name, title, 'System', now, true),
      env.DB.prepare(
        `INSERT INTO room_meta (room_name, created, last_activity, message_count, is_permanent)
         SELECT ?, ?, ?, 0, ? WHERE NOT EXISTS (SELECT 1 FROM room_meta WHERE room_name = ?)`
      ).bind(name, now, now, true, name)
    ])
  );
}
// Letras de cualquier idioma, números, espacios, guiones. Sin nombres que parezcan del sistema
function cleanGameName(name) {
  if (typeof name !== 'string') return '';
  const clean = name.normalize('NFKC').replace(/[^\p{L}\p{N} _-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
  if (clean.length < 2 || /^(admin|administrador|moderador|sistema|system|soporte|minigeo)$/i.test(clean)) return '';
  return clean;
}
const cleanGameText = (text) =>
  typeof text === 'string' ? text.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 200) : '';
const readSystem = (system) => (Object.hasOwn(GAME_ROOMS, system) ? system : 'helios');

async function handleGame(r, env, action) {
  if (r.method !== 'POST') return res({ error: 'Method not allowed' }, 405);
  if (!hasSecrets(env)) return res({ error: 'Game chat not configured' }, 503);
  let body;
  try {
    body = await r.json();
  } catch {
    body = null;
  }
  if (!body || typeof body !== 'object') return res({ error: 'Invalid request' }, 400);
  await prepareGame(env);
  if (action === 'session') return gameSession(r, env, body);
  const userId = await getGameUser(r, env);
  if (!userId) return res({ error: 'Game session required' }, 401);
  const player = await env.DB.prepare('SELECT * FROM qf_players WHERE user_id = ?').bind(userId).first();
  if (!player) return res({ error: 'Game session required' }, 401);
  if (action === 'sync') return gameSync(env, player, body);
  if (action === 'say') return gameSay(env, player, body);
  if (action === 'invite') return gameInvite(env, player, body);
  if (action === 'answer') return gameAnswer(env, player, body);
  if (action === 'leave') return gameLeave(env, player);
  return res({ error: 'Not found' }, 404);
}
// Crea la sesión o renueva la que ya tenía. También sirve para cambiar el nombre
async function gameSession(r, env, { name, system }) {
  const now = Date.now();
  const known = await getGameUser(r, env);
  const player = known && (await env.DB.prepare('SELECT * FROM qf_players WHERE user_id = ?').bind(known).first());
  const userId = known || `qf_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  const wanted = cleanGameName(name);
  if (name && !wanted) return res({ error: 'Invalid name' }, 400);
  let finalName = wanted || player?.name || `Piloto ${userId.slice(-4).toUpperCase()}`;
  const taken = await env.DB.prepare('SELECT 1 FROM qf_players WHERE name = ? AND user_id != ? LIMIT 1').bind(finalName, userId).first();
  if (taken) {
    if (wanted) return res({ error: 'Name taken' }, 409);
    finalName = `Piloto ${userId.slice(-8).toUpperCase()}`;
  }
  const group = player && now - player.seen < GROUP_AWAY_MS ? player.group_id : null;
  await env.DB.prepare(
    `INSERT INTO qf_players (user_id, name, system, seen, group_id) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET name = excluded.name, system = excluded.system, seen = excluded.seen, group_id = excluded.group_id`
  )
    .bind(userId, finalName, readSystem(system), now, group)
    .run();
  if (!player) {
    // Limpieza: jugadores que no vuelven hace 90 días (su sesión ya venció) e invitaciones viejas
    await env.DB.batch([
      env.DB.prepare('DELETE FROM qf_players WHERE seen < ?').bind(now - GAME_SESSION_MS),
      env.DB.prepare('DELETE FROM qf_invites WHERE created < ?').bind(now - INVITE_MS)
    ]);
  }
  return res({ token: await genToken(userId, env), id: userId, name: finalName });
}
// Un solo pedido trae todo: mensajes nuevos, grupo e invitaciones
async function gameSync(env, player, { system, since = {}, list, room, away }) {
  const now = Date.now();
  const recent = (gameSyncs.get(player.user_id) || []).filter((time) => now - time < 60000);
  if (recent.length >= GAME_SYNCS_PER_MINUTE) return res({ error: 'Rate limit' }, 429);
  recent.push(now);
  gameSyncs.set(player.user_id, recent);
  if (gameSyncs.size > 2000) gameSyncs.clear();

  const here = readSystem(system);
  const roomNumber = Number.isInteger(room) && room > 0 && room < 10 ? room : 0;
  // Quien tiene el juego en segundo plano deja de figurar como conectado
  if (!away && (here !== player.system || roomNumber !== player.room || now - player.seen > ONLINE_MS / 3)) {
    await env.DB.prepare('UPDATE qf_players SET system = ?, room = ?, seen = ? WHERE user_id = ?')
      .bind(here, roomNumber, now, player.user_id)
      .run();
  }
  const cursor = (value) => (typeof value === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(value) ? value : null);
  const messages = (room, from, limit) =>
    env.DB.prepare(
      'SELECT id, user_id, user_name, message, timestamp FROM messages WHERE room_name = ? AND timestamp > ? ORDER BY timestamp DESC LIMIT ?'
    ).bind(room, from || new Date(now - 24 * 60 * 60 * 1000).toISOString(), from ? 50 : limit);
  const groupId = player.group_id || '';
  const queries = [
    messages('global', cursor(since.global), 20),
    messages(`qf-${here}`, cursor(since.local), 10),
    env.DB.prepare('SELECT id, user_id, user_name, message, created FROM qf_group_messages WHERE group_id = ? AND id > ? ORDER BY id DESC LIMIT 30').bind(
      groupId,
      Number.isInteger(since.group) ? since.group : 0
    ),
    env.DB.prepare('SELECT user_id, name, system, room, seen FROM qf_players WHERE group_id = ? AND seen > ? ORDER BY name').bind(groupId, now - GROUP_AWAY_MS),
    env.DB.prepare(
      `SELECT i.group_id, i.from_id, p.name FROM qf_invites i JOIN qf_players p ON p.user_id = i.from_id
       WHERE i.to_id = ? AND i.created > ? ORDER BY i.created DESC LIMIT 5`
    ).bind(player.user_id, now - INVITE_MS),
    // Cuántos más juegan en este sistema: el juego solo abre la sala multijugador si hay alguien
    env.DB.prepare('SELECT COUNT(*) AS total FROM qf_players WHERE seen > ? AND system = ? AND user_id != ?').bind(
      now - ONLINE_MS,
      here,
      player.user_id
    )
  ];
  // La lista de conectados solo se pide con el panel del grupo abierto
  if (list) {
    queries.push(
      env.DB.prepare(
        `SELECT user_id, name, system, group_id FROM qf_players WHERE seen > ? AND user_id != ?
         ORDER BY CASE WHEN system = ? THEN 0 ELSE 1 END, name LIMIT 40`
      ).bind(now - ONLINE_MS, player.user_id, here)
    );
  }
  const [global, local, group, members, invites, near, online] = (await env.DB.batch(queries)).map(({ results }) => results);
  const pack = (row) => ({ id: row.id, u: row.user_id, n: row.user_name, m: row.message, t: row.timestamp });
  return res({
    name: player.name,
    system: here,
    near: near[0].total,
    global: global.reverse().map(pack),
    local: local.reverse().map(pack),
    group: player.group_id && {
      id: player.group_id,
      members: members.map((row) => ({ u: row.user_id, n: row.name, s: row.system, r: row.room, on: now - row.seen < ONLINE_MS })),
      messages: group.reverse().map((row) => ({ id: row.id, u: row.user_id, n: row.user_name, m: row.message }))
    },
    invites: invites.map((row) => ({ g: row.group_id, u: row.from_id, n: row.name })),
    online: online?.map((row) => ({ u: row.user_id, n: row.name, s: row.system, busy: Boolean(row.group_id) }))
  });
}
async function gameSay(env, player, { channel, text }) {
  const muted = await env.DB.prepare('SELECT until_time FROM muted_users WHERE user_id = ? AND until_time > ?')
    .bind(player.user_id, new Date().toISOString())
    .first();
  if (muted) return res({ error: 'Muted', until: muted.until_time }, 403);
  const clean = cleanGameText(text);
  if (!clean) return res({ error: 'Invalid message' }, 400);
  if (channel === 'group') {
    if (!player.group_id) return res({ error: 'No group' }, 409);
    await addGroupMessage(env, player.group_id, player.user_id, player.name, clean);
    return res({ success: true });
  }
  if (channel !== 'global' && channel !== 'local') return res({ error: 'Invalid channel' }, 400);
  // Estas salas también se leen desde la página del chat: se limpian igual que allá
  const message = cleanMessage(clean);
  if (!message) return res({ error: 'Invalid message' }, 400);
  const room = channel === 'global' ? 'global' : `qf-${player.system}`;
  const timestamp = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO messages (id, room_name, user_id, user_name, message, timestamp) VALUES (?, ?, ?, ?, ?, ?)').bind(
      genId(),
      room,
      player.user_id,
      player.name,
      message,
      timestamp
    ),
    env.DB.prepare('UPDATE room_meta SET last_activity = ?, message_count = message_count + 1 WHERE room_name = ?').bind(timestamp, room),
    env.DB.prepare(
      'DELETE FROM messages WHERE room_name = ? AND timestamp < (SELECT timestamp FROM messages WHERE room_name = ? ORDER BY timestamp DESC LIMIT 1 OFFSET 199)'
    ).bind(room, room)
  ]);
  return res({ success: true });
}
// userId vacío: aviso del sistema ("entró", "salió")
async function addGroupMessage(env, groupId, userId, name, text) {
  await env.DB.batch([
    env.DB.prepare('INSERT INTO qf_group_messages (group_id, user_id, user_name, message, created) VALUES (?, ?, ?, ?, ?)').bind(
      groupId,
      userId,
      name,
      text,
      Date.now()
    ),
    env.DB.prepare(
      'DELETE FROM qf_group_messages WHERE group_id = ? AND id < (SELECT id FROM qf_group_messages WHERE group_id = ? ORDER BY id DESC LIMIT 1 OFFSET 99)'
    ).bind(groupId, groupId)
  ]);
}
async function countGroup(env, groupId) {
  const row = await env.DB.prepare('SELECT COUNT(*) AS total FROM qf_players WHERE group_id = ? AND seen > ?')
    .bind(groupId, Date.now() - GROUP_AWAY_MS)
    .first();
  return row.total;
}
async function gameInvite(env, player, { to, name }) {
  const now = Date.now();
  const target =
    typeof to === 'string'
      ? await env.DB.prepare('SELECT * FROM qf_players WHERE user_id = ?').bind(to).first()
      : await env.DB.prepare('SELECT * FROM qf_players WHERE name = ?').bind(cleanGameName(name)).first();
  if (!target || now - target.seen > ONLINE_MS) return res({ error: 'Not online' }, 404);
  if (target.user_id === player.user_id) return res({ error: 'Self' }, 400);
  if (player.group_id && target.group_id === player.group_id) return res({ error: 'Already in group' }, 409);
  const { total } = await env.DB.prepare('SELECT COUNT(*) AS total FROM qf_invites WHERE from_id = ? AND created > ?')
    .bind(player.user_id, now - INVITE_MS)
    .first();
  if (total >= 8) return res({ error: 'Too many invites' }, 429);
  let groupId = player.group_id;
  if (groupId && (await countGroup(env, groupId)) >= GROUP_MAX) return res({ error: 'Group full' }, 409);
  if (!groupId) {
    groupId = crypto.randomUUID();
    await env.DB.prepare('UPDATE qf_players SET group_id = ? WHERE user_id = ? AND group_id IS NULL').bind(groupId, player.user_id).run();
  }
  await env.DB.prepare('INSERT OR REPLACE INTO qf_invites (to_id, from_id, group_id, created) VALUES (?, ?, ?, ?)')
    .bind(target.user_id, player.user_id, groupId, now)
    .run();
  return res({ success: true, name: target.name });
}
async function gameAnswer(env, player, { group, accept }) {
  if (typeof group !== 'string') return res({ error: 'Invalid group' }, 400);
  const invite = await env.DB.prepare('SELECT * FROM qf_invites WHERE to_id = ? AND group_id = ? AND created > ?')
    .bind(player.user_id, group, Date.now() - INVITE_MS)
    .first();
  await env.DB.prepare('DELETE FROM qf_invites WHERE to_id = ? AND group_id = ?').bind(player.user_id, group).run();
  if (!accept) {
    if (invite) await addGroupMessage(env, group, '', '', `${player.name} no aceptó la invitación`);
    return res({ success: true });
  }
  if (!invite || !(await countGroup(env, group))) return res({ error: 'Invite expired' }, 410);
  const joined = await env.DB.prepare(
    `UPDATE qf_players SET group_id = ? WHERE user_id = ?
     AND (SELECT COUNT(*) FROM qf_players WHERE group_id = ? AND seen > ?) < ?`
  )
    .bind(group, player.user_id, group, Date.now() - GROUP_AWAY_MS, GROUP_MAX)
    .run();
  if (!joined.meta.changes) return res({ error: 'Group full' }, 409);
  if (player.group_id && player.group_id !== group) await afterLeaving(env, player.group_id, player.name);
  await addGroupMessage(env, group, '', '', `${player.name} entró al grupo`);
  return res({ success: true });
}
async function gameLeave(env, player) {
  if (!player.group_id) return res({ error: 'No group' }, 409);
  await env.DB.prepare('UPDATE qf_players SET group_id = NULL WHERE user_id = ?').bind(player.user_id).run();
  await afterLeaving(env, player.group_id, player.name);
  return res({ success: true });
}
async function afterLeaving(env, groupId, name) {
  if (await countGroup(env, groupId)) {
    await addGroupMessage(env, groupId, '', '', `${name} salió del grupo`);
    return;
  }
  // Se fue el último: se borra todo lo del grupo
  await env.DB.batch(
    ['DELETE FROM qf_group_messages WHERE group_id = ?', 'DELETE FROM qf_invites WHERE group_id = ?', 'UPDATE qf_players SET group_id = NULL WHERE group_id = ?'].map(
      (sql) => env.DB.prepare(sql).bind(groupId)
    )
  );
}
