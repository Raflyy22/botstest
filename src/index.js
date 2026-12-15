require('dotenv').config();
const { Telegraf, Markup } = require('telegraf');
const admin = require('firebase-admin');
if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: (process.env.FIREBASE_PRIVATE_KEY||'').replace(/\\n/g,'\n') }) });
}
const db = admin.firestore();
const CFG = require('./config');
const bot = new Telegraf(process.env.BOT_TOKEN);
const ADMIN_ID = String(process.env.ADMIN_ID||'');
const now = () => Date.now();
const fmt = (n) => new Intl.NumberFormat('id-ID').format(n||0);
async function getUser(id){
  const ref = db.collection('users').doc(String(id));
  let s = await ref.get();
  if(!s.exists){
    const data = { telegram_id:String(id), coins:100, diamonds:0, balance_rp:0, level:1, xp:0, is_vip:false, vip_since:null, dana_number:'', total_deposit:0, total_wd:0, last_daily:'', created_at:now(), referral_code:'REF'+String(id).slice(-6), referred_by:null, pending_deposit_id:null };
    await ref.set(data);
    await db.collection('farms').doc(String(id)).set({ lahan:[{slot:1, tanaman:'padi', tanam_at:now(), panen_at:now()+3600*1000, status:'tumbuh'}], hewan:[], alat:[] });
    return data;
  }
  return s.data();
}
async function getCfg(){
  const s = await db.collection('config').doc('game').get();
  if(!s.exists){ const d={musim:'hujan', qris:{dana:{url:'',nama:'',aktif:true},gopay:{url:'',nama:'',aktif:true},seabank:{url:'',nama:'',aktif:true}}}; await db.collection('config').doc('game').set(d); return d; }
  return s.data();
}
function isAdmin(ctx){ return String(ctx.from.id)===ADMIN_ID; }
function mainMenu(){
  return Markup.inlineKeyboard([
    [Markup.button.callback('Kebun Saya','KEBUN'), Markup.button.callback('Ternak Saya','TERNAK')],
    [Markup.button.callback('Toko','TOKO'), Markup.button.callback('Deposit Diamond','DEPOSIT')],
    [Markup.button.callback('VIP SULTAN - Rp 15.000','VIP')],
    [Markup.button.callback('WD ke DANA','WD'), Markup.button.callback('Undang Teman','REF')],
    [Markup.button.callback('Leaderboard','LEADER'), Markup.button.callback('Daily Bonus','DAILY')],
    [Markup.button.callback('Info & Aturan','INFO')],
  ]);
}
bot.start(async (ctx)=>{
  const u = await getUser(ctx.from.id);
  const payload = ctx.startPayload;
  if(payload && payload.startsWith('REF') && !u.referred_by){
    await db.collection('users').doc(String(ctx.from.id)).update({referred_by:payload});
    const q = await db.collection('users').where('referral_code','==',payload).limit(1).get();
    if(!q.empty){ const inv=q.docs[0]; await inv.ref.update({coins:(inv.data().coins||0)+500}); }
  }
  await ctx.replyWithHTML('<b>Selamat datang di KEBUN SULTAN!</b>\n\nKamu dapat <b>1 Lahan + Bibit Padi Gratis</b>.\nKoin: <b>'+fmt(u.coins)+'</b> | Diamond: <b>'+fmt(u.diamonds)+'</b>\n'+(u.is_vip?'Status: VIP SULTAN':'Status: Petani Biasa')+'\n\nTanam, Panen, Jual, WD ke DANA!\nDeposit & VIP pakai QRIS (DANA/GoPay/SeaBank) - Manual, dicek admin.', mainMenu());
});
bot.command('menu', async (ctx)=>{ await ctx.reply('Pilih menu:', mainMenu()); });
bot.action('MENU', async (ctx)=>{ await ctx.editMessageText('Pilih menu:', mainMenu()); });
bot.action('KEBUN', async (ctx)=>{
  const u = await getUser(ctx.from.id);
  const f = (await db.collection('farms').doc(String(ctx.from.id)).get()).data()||{lahan:[]};
  let txt = '<b>Kebun Kamu</b>\nKoin: <b>'+fmt(u.coins)+'</b> | Level: '+u.level+(u.is_vip?' VIP':'')+'\n\n';
  const btns=[];
  f.lahan.forEach((l,i)=>{
    const b = CFG.BIBIT[l.tanaman];
    const siap = l.tanaman && now()>=l.panen_at;
    const sisa = l.tanaman ? Math.max(0, Math.ceil((l.panen_at-now())/60000)) : 0;
    txt += (i+1)+'. '+(b?b.nama:'Lahan Kosong')+' - '+(l.tanaman?(siap?'SIAP PANEN!':sisa+' menit lagi'):'Kosong')+'\n';
    if(l.tanaman && siap) btns.push([Markup.button.callback('Panen Lahan '+(i+1),'PANEN_'+i)]);
    if(!l.tanaman) btns.push([Markup.button.callback('Tanam Lahan '+(i+1),'TANAM_'+i)]);
  });
  btns.push([Markup.button.callback('Toko','TOKO'), Markup.button.callback('Menu','MENU')]);
  await ctx.editMessageText(txt,{parse_mode:'HTML', ...Markup.inlineKeyboard(btns)});
});
bot.action(/PANEN_(\d+)/, async (ctx)=>{
  const idx = parseInt(ctx.match[1]); const uid=String(ctx.from.id);
  const u = await getUser(uid); const fs = await db.collection('farms').doc(uid).get(); const farm=fs.data();
  const l = farm.lahan[idx]; if(!l||!l.tanaman) return ctx.answerCbQuery('Lahan kosong');
  if(now()<l.panen_at) return ctx.answerCbQuery('Belum waktunya panen');
  let hasil = CFG.BIBIT[l.tanaman].hasilKoin;
  if(u.is_vip) hasil = Math.floor(hasil*1.5);
  const cfg = await getCfg();
  if(cfg.musim==='hujan' && l.tanaman==='padi') hasil*=2;
  if(cfg.musim==='kemarau' && l.tanaman==='cabai') hasil*=2;
  farm.lahan[idx]={slot:l.slot, tanaman:null, tanam_at:null, panen_at:null, status:'kosong'};
  await db.collection('farms').doc(uid).update({lahan:farm.lahan});
  await db.collection('users').doc(uid).update({coins:u.coins+hasil, xp:(u.xp||0)+10});
  await ctx.answerCbQuery('Panen berhasil! +'+fmt(hasil)+' Koin');
  await ctx.reply('Panen berhasil! Dapat <b>'+fmt(hasil)+' Koin</b>!',{parse_mode:'HTML'});
});
bot.action(/TANAM_(\d+)/, async (ctx)=>{
  const idx=parseInt(ctx.match[1]);
  const btns = Object.entries(CFG.BIBIT).map(([k,v])=>[Markup.button.callback(v.nama+' - '+(v.hargaKoin?v.hargaKoin+' Koin':v.hargaDiamond+' Diamond')+' ('+v.waktuJam+' jam)','DOTALAM_'+idx+'_'+k)]);
  btns.push([Markup.button.callback('Kembali','KEBUN')]);
  await ctx.editMessageText('Pilih bibit:', Markup.inlineKeyboard(btns));
});
bot.action(/DOTALAM_(\d+)_(.+)/, async (ctx)=>{
  const idx=parseInt(ctx.match[1]); const key=ctx.match[2]; const uid=String(ctx.from.id);
  const u=await getUser(uid); const b=CFG.BIBIT[key]; if(!b) return ctx.answerCbQuery('Bibit tidak ada');
  if(b.vipOnly && !u.is_vip) return ctx.answerCbQuery('Khusus VIP! Beli VIP Rp 15.000 dulu');
  if(b.hargaKoin){ if(u.coins<b.hargaKoin) return ctx.answerCbQuery('Koin kurang!'); await db.collection('users').doc(uid).update({coins:u.coins-b.hargaKoin}); }
  if(b.hargaDiamond){ if(u.diamonds<b.hargaDiamond) return ctx.answerCbQuery('Diamond kurang! Deposit dulu'); await db.collection('users').doc(uid).update({diamonds:u.diamonds-b.hargaDiamond}); }
  let jam=b.waktuJam; if(u.is_vip) jam=jam*0.7;
  const fs=await db.collection('farms').doc(uid).get(); const farm=fs.data();
  farm.lahan[idx]={slot:idx+1, tanaman:key, tanam_at:now(), panen_at:now()+jam*3600*1000, status:'tumbuh'};
  await db.collection('farms').doc(uid).update({lahan:farm.lahan});
  await ctx.answerCbQuery('Berhasil tanam '+b.nama);
  await ctx.reply('Berhasil tanam <b>'+b.nama+'</b>! Panen dalam '+jam.toFixed(1)+' jam.',{parse_mode:'HTML'});
});
bot.action('TOKO', async (ctx)=>{
  await ctx.editMessageText('<b>Toko Kebun Sultan</b>\n\nBibit dibeli lewat menu Tanam. Diamond dipakai di Toko Diamond.',{parse_mode:'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('Toko Diamond','TOKO_DIAMOND')],[Markup.button.callback('Toko VIP','TOKO_VIP')],[Markup.button.callback('Menu','MENU')]])});
});
bot.action('TOKO_DIAMOND', async (ctx)=>{
  let txt='<b>Toko Diamond</b>\n'; Object.entries(CFG.ITEM_DIAMOND).forEach(([k,v])=> txt+='\n'+v.nama+' - '+v.diamond+' Diamond\n'+v.desc+'\n');
  await ctx.editMessageText(txt,{parse_mode:'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('Deposit Diamond','DEPOSIT'), Markup.button.callback('Menu','MENU')]])});
});
bot.action('TOKO_VIP', async (ctx)=>{
  const u=await getUser(ctx.from.id); if(!u.is_vip) return ctx.editMessageText('Toko VIP khusus VIP! Beli VIP Rp 15.000 dulu.', Markup.inlineKeyboard([[Markup.button.callback('Beli VIP','VIP')]]));
  await ctx.editMessageText('Toko VIP\n\nStroberi Emas - 150 Diamond (Hasil 20.000 Koin)\nPupuk Instan VIP - 15 Diamond', {parse_mode:'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('Menu','MENU')]])});
});
async function showDeposit(ctx, type){
  const cfg = await getCfg(); const qris = cfg.qris||{};
  const methods=[];
  if(qris.dana?.aktif) methods.push([Markup.button.callback('DANA (QRIS)','PAY_DANA_'+type)]);
  if(qris.gopay?.aktif) methods.push([Markup.button.callback('GoPay (QRIS)','PAY_GOPAY_'+type)]);
  if(qris.seabank?.aktif) methods.push([Markup.button.callback('SeaBank (QRIS)','PAY_SEABANK_'+type)]);
  if(methods.length===0) return ctx.reply('Metode pembayaran sedang nonaktif. Hubungi admin.');
  const title = type==='VIP' ? '<b>Beli VIP SULTAN - Rp 15.000 (Permanen)</b>\n\nPanen +50%, Waktu -30%, Anti Layu, Auto-Panen\nMin WD Rp 10.000, Bebas Fee, WD Prioritas\nGratis Lahan Premium + Ayam Super' : '<b>Deposit Diamond</b>\n\nTani 10k = 100 Diamond\nJuragan 25k = 280 Diamond\nSultan 50k = 600 Diamond\nRaja 100k = 1300 Diamond';
  await ctx.replyWithHTML(title, Markup.inlineKeyboard([...methods, [Markup.button.callback('Menu','MENU')]]));
}
bot.action('DEPOSIT', async (ctx)=> showDeposit(ctx,'DIAMOND'));
bot.action('VIP', async (ctx)=> showDeposit(ctx,'VIP'));
bot.action(/PAY_(DANA|GOPAY|SEABANK)_(DIAMOND|VIP)/, async (ctx)=>{
  const method = ctx.match[1].toLowerCase(); const type=ctx.match[2];
  const cfg = await getCfg(); const q = (cfg.qris||{})[method];
  if(!q||!q.url) return ctx.answerCbQuery('QRIS untuk metode ini belum diupload admin');
  const id = 'DEP'+Date.now();
  await db.collection('deposits').doc(id).set({id, user_id:String(ctx.from.id), type, method, amount_rp: type==='VIP'?15000:0, status:'waiting_proof', created_at:now()});
  await ctx.replyWithPhoto(q.url, { caption: 'Bayar via '+method.toUpperCase()+' - QRIS\n\n'+(type==='VIP'?'Paket: VIP SULTAN - Rp 15.000':'Paket Diamond: Tani 10k / Juragan 25k / Sultan 50k / Raja 100k')+'\nAtas Nama: '+(q.nama||'-')+'\n\n1. Scan QRIS ini dari aplikasi '+method.toUpperCase()+'\n2. Transfer sesuai nominal\n3. Kirim foto bukti transfer ke sini\n\nOrder ID: '+id, parse_mode:'HTML' });
  await ctx.reply('Silakan kirim foto bukti transfer sekarang (kirim sebagai foto). Admin akan cek mutasi & approve manual.');
  await db.collection('users').doc(String(ctx.from.id)).update({pending_deposit_id:id});
});
bot.on('photo', async (ctx)=>{
  const uid=String(ctx.from.id);
  if(isAdmin(ctx)){
    const cap=(ctx.message.caption||'').toLowerCase(); let key=null;
    if(cap.includes('qris_dana')) key='dana'; if(cap.includes('qris_gopay')) key='gopay'; if(cap.includes('qris_seabank')) key='seabank';
    if(key){
      const photo=ctx.message.photo[ctx.message.photo.length-1];
      const cfg=await getCfg(); cfg.qris = cfg.qris||{}; cfg.qris[key]={url:photo.file_id, nama:cap.replace('qris_'+key,'').trim()||key.toUpperCase(), aktif:true};
      await db.collection('config').doc('game').set({qris:cfg.qris},{merge:true});
      return ctx.reply('QRIS '+key.toUpperCase()+' tersimpan! User sekarang bisa deposit via '+key.toUpperCase()+'.');
    }
    return;
  }
  const u=await getUser(uid); const pending=u.pending_deposit_id; if(!pending) return;
  const photo = ctx.message.photo[ctx.message.photo.length-1];
  await db.collection('deposits').doc(pending).update({bukti_file_id:photo.file_id, status:'pending', bukti_at:now()});
  await db.collection('users').doc(uid).update({pending_deposit_id:null});
  await ctx.reply('Bukti diterima! Menunggu verifikasi admin (cek mutasi DANA/GoPay/SeaBank).');
  try{ await ctx.telegram.sendMessage(ADMIN_ID, 'Deposit Baru! User: '+ctx.from.first_name+' ID: '+uid+' Order: '+pending+' Cek mutasi & approve di /admin'); await ctx.telegram.sendPhoto(ADMIN_ID, photo.file_id, {caption:'Bukti '+pending}); }catch(e){}
});
bot.action('WD', async (ctx)=>{
  const u=await getUser(ctx.from.id);
  await ctx.replyWithHTML('<b>WD ke DANA (Hanya DANA)</b>\n\nKoin: <b>'+fmt(u.coins)+'</b>\nMin WD: <b>Rp '+fmt(u.is_vip?CFG.MIN_WD_VIP:CFG.MIN_WD_BIASA)+'</b> | Fee: <b>Rp '+fmt(u.is_vip?0:CFG.FEE_WD_BIASA)+'</b>\nNomor DANA: <b>'+(u.dana_number||'Belum diisi')+'</b>\n\nKetik: <code>/wd 20000 081234567890</code>', Markup.inlineKeyboard([[Markup.button.callback('Menu','MENU')]]));
});
bot.command('wd', async (ctx)=>{
  const args=ctx.message.text.split(' '); const amount=parseInt(args[1]); const nomor=args[2];
  const u=await getUser(ctx.from.id);
  const min=u.is_vip?CFG.MIN_WD_VIP:CFG.MIN_WD_BIASA; const max=u.is_vip?CFG.MAX_WD_VIP:CFG.MAX_WD_BIASA; const fee=u.is_vip?0:CFG.FEE_WD_BIASA;
  if(!amount||!nomor) return ctx.reply('Format: /wd 20000 081234567890');
  if(amount<min) return ctx.reply('Min WD Rp '+fmt(min));
  if(amount>max) return ctx.reply('Maks WD Rp '+fmt(max)+' per hari');
  const need=amount*10;
  if(u.coins<need) return ctx.reply('Koin kurang! Butuh '+fmt(need)+' Koin untuk WD Rp '+fmt(amount));
  const id='WD'+Date.now();
  await db.collection('withdrawals').doc(id).set({id, user_id:String(ctx.from.id), dana_number:nomor, amount_rp:amount, amount_koin:need, fee, net:amount-fee, status:'pending', created_at:now()});
  await db.collection('users').doc(String(ctx.from.id)).update({coins:u.coins-need, dana_number:nomor});
  await ctx.reply('Request WD diterima! Rp '+fmt(amount)+' ke DANA '+nomor+' Fee: Rp '+fmt(fee)+' Diterima: Rp '+fmt(amount-fee)+' Status: Menunggu admin kirim.');
  try{ await ctx.telegram.sendMessage(ADMIN_ID, 'WD Baru! User: '+ctx.from.first_name+' WD: Rp '+fmt(amount)+' ke DANA '+nomor+' (Net Rp '+fmt(amount-fee)+') Order: '+id); }catch(e){}
});
bot.action('REF', async (ctx)=>{ const u=await getUser(ctx.from.id); await ctx.replyWithHTML('Undang Teman\n\nLink kamu:\n<code>https://t.me/'+ctx.botInfo.username+'?start='+u.referral_code+'</code>\n\nTeman join = kamu dapat 500 Koin + 10% hasil panen teman.'); });
bot.action('LEADER', async (ctx)=>{ const q=await db.collection('users').orderBy('coins','desc').limit(10).get(); let t='<b>Top Petani Terkaya</b>\n\n'; q.docs.forEach((d,i)=> t+=(i+1)+'. '+d.id+' - '+fmt(d.data().coins||0)+' Koin '+(d.data().is_vip?'VIP':'')+'\n'); await ctx.replyWithHTML(t); });
bot.action('DAILY', async (ctx)=>{ const u=await getUser(ctx.from.id); const today=new Date().toDateString(); if(u.last_daily===today) return ctx.answerCbQuery('Sudah klaim hari ini'); await db.collection('users').doc(String(ctx.from.id)).update({coins:u.coins+200, last_daily:today}); await ctx.answerCbQuery('Daily Bonus +200 Koin!'); await ctx.reply('Daily Bonus: +200 Koin!'); });
bot.action('INFO', async (ctx)=>{ await ctx.replyWithHTML('Info Kebun Sultan\n\nDeposit untuk membeli Diamond & Item Virtual. Diamond tidak bisa diuangkan. Koin hasil panen bisa ditukar Saldo DANA sesuai syarat.\nWD hanya ke DANA. Deposit via QRIS (DANA/GoPay/SeaBank) manual, dicek admin.\nIni game hiburan, bukan investasi.'); });
bot.action('TERNAK', async (ctx)=>{ await ctx.reply('Fitur Ternak: Ayam & Sapi aktif di update berikutnya. Fokus Kebun dulu ya!'); });
bot.command('admin', async (ctx)=>{
  if(!isAdmin(ctx)) return ctx.reply('Kamu bukan admin');
  await ctx.replyWithHTML('<b>Panel Admin</b>', Markup.inlineKeyboard([[Markup.button.callback('Deposit Pending','ADMIN_DEP'), Markup.button.callback('WD Pending','ADMIN_WD')],[Markup.button.callback('Statistik','ADMIN_STAT')],[Markup.button.callback('Broadcast','ADMIN_BROADCAST')]]));
});
bot.action('ADMIN_DEP', async (ctx)=>{
  const q=await db.collection('deposits').where('status','==','pending').limit(10).get(); if(q.empty) return ctx.answerCbQuery('Tidak ada deposit pending');
  for(const d of q.docs){ const data=d.data(); await ctx.replyWithHTML('Deposit <code>'+data.id+'</code>\nUser: <code>'+data.user_id+'</code>\nType: '+data.type+' | Metode: '+data.method+' | Nominal: Rp '+fmt(data.amount_rp||0), Markup.inlineKeyboard([[Markup.button.callback('Approve','APPROVE_'+data.id), Markup.button.callback('Tolak','REJECT_'+data.id)]])); if(data.bukti_file_id) await ctx.telegram.sendPhoto(ctx.from.id, data.bukti_file_id); }
});
bot.action(/APPROVE_(.+)/, async (ctx)=>{
  const id=ctx.match[1]; const snap=await db.collection('deposits').doc(id).get(); if(!snap.exists) return ctx.answerCbQuery('Tidak ditemukan');
  const dep=snap.data(); await db.collection('deposits').doc(id).update({status:'approved'});
  const u=await getUser(dep.user_id);
  if(dep.type==='VIP'){
    await db.collection('users').doc(dep.user_id).update({is_vip:true, vip_since:now(), total_deposit:(u.total_deposit||0)+15000});
    const fSnap=await db.collection('farms').doc(dep.user_id).get(); const f=fSnap.data(); f.lahan.push({slot:f.lahan.length+1, tanaman:null, status:'kosong'}); await db.collection('farms').doc(dep.user_id).update({lahan:f.lahan, hewan:[...(f.hewan||[]), {type:'ayam_super', jumlah:1}]});
    await ctx.telegram.sendMessage(dep.user_id,'VIP SULTAN AKTIF! Kamu resmi VIP Permanen! Panen +50%, Anti Layu, Min WD Rp 10.000, Bebas Fee!');
  } else {
    let diamond=100; if(dep.amount_rp>=100000) diamond=1300; else if(dep.amount_rp>=50000) diamond=600; else if(dep.amount_rp>=25000) diamond=280; else if(dep.amount_rp>=10000) diamond=100; else diamond=100;
    // Jika amount 0 (user belum isi nominal Diamond), default 100, admin bisa edit manual di Firestore jika perlu
    await db.collection('users').doc(dep.user_id).update({diamonds:(u.diamonds||0)+diamond, total_deposit:(u.total_deposit||0)+(dep.amount_rp||0)});
    await ctx.telegram.sendMessage(dep.user_id,'Deposit berhasil! +'+diamond+' Diamond masuk!');
  }
  await ctx.answerCbQuery('Approved!'); await ctx.editMessageText('Approved '+id);
});
bot.action(/REJECT_(.+)/, async (ctx)=>{ await db.collection('deposits').doc(ctx.match[1]).update({status:'rejected'}); await ctx.answerCbQuery('Ditolak'); await ctx.editMessageText('Ditolak '+ctx.match[1]); });
bot.action('ADMIN_WD', async (ctx)=>{
  const q=await db.collection('withdrawals').where('status','==','pending').limit(10).get(); if(q.empty) return ctx.answerCbQuery('Tidak ada WD pending');
  for(const d of q.docs){ const w=d.data(); await ctx.reply('WD '+w.id+'\nUser '+w.user_id+'\nRp '+fmt(w.amount_rp)+' ke DANA '+w.dana_number+' (Net Rp '+fmt(w.net)+')\nTransfer dulu di DANA, lalu klik Done.', Markup.inlineKeyboard([[Markup.button.callback('Sudah Dikirim','WD_DONE_'+w.id)]])); }
});
bot.action(/WD_DONE_(.+)/, async (ctx)=>{ const id=ctx.match[1]; const s=await db.collection('withdrawals').doc(id).get(); if(!s.exists) return; await db.collection('withdrawals').doc(id).update({status:'done'}); await ctx.telegram.sendMessage(s.data().user_id, 'WD Berhasil! Rp '+fmt(s.data().net)+' sudah dikirim ke DANA '+s.data().dana_number); await ctx.answerCbQuery('WD Done'); await ctx.editMessageText('WD Done '+id); });
bot.action('ADMIN_STAT', async (ctx)=>{ const uSnap=await db.collection('users').get(); const depSnap=await db.collection('deposits').where('status','==','approved').get(); let tot=0; depSnap.forEach(d=> tot+=d.data().amount_rp||0); await ctx.reply('Total User: '+uSnap.size+'\nTotal Deposit Approved: Rp '+fmt(tot)); });
bot.action('ADMIN_BROADCAST', async (ctx)=>{ await ctx.reply('Untuk broadcast, ketik: /broadcast pesan kamu'); });
bot.command('broadcast', async (ctx)=>{ if(!isAdmin(ctx)) return; const msg=ctx.message.text.replace('/broadcast','').trim(); if(!msg) return ctx.reply('Isi pesan'); const users=await db.collection('users').get(); let ok=0; for(const d of users.docs){ try{ await ctx.telegram.sendMessage(d.id, 'PENGUMUMAN: '+msg); ok++; }catch(e){} } await ctx.reply('Broadcast terkirim ke '+ok+' user'); });
bot.launch().then(()=> console.log('Kebun Sultan Bot jalan!'));
process.once('SIGINT', ()=> bot.stop('SIGINT'));
process.once('SIGTERM', ()=> bot.stop('SIGTERM'));
