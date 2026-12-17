// 작품 마을: Firebase(익명 로그인 + Realtime Database)로 claude.ai 기능(db·user·room)을 대신함
(function(){
  var cfg={apiKey:"AIzaSyCBVvwFAsYDaZYKINO6OpYVA1xHNvdpdBs",authDomain:"fall-creative-writing.firebaseapp.com",
    databaseURL:"https://fall-creative-writing-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId:"fall-creative-writing",storageBucket:"fall-creative-writing.firebasestorage.app",
    messagingSenderId:"1097958909992",appId:"1:1097958909992:web:189ec31d04853903216d1d"};
  if(!window.firebase){window.claude={use:async function(){return null;}};return;}
  firebase.initializeApp(cfg);
  var auth=firebase.auth(),rdb=firebase.database();
  var ready=new Promise(function(ok,no){
    var done=false;auth.onAuthStateChanged(function(u){if(u&&!done){done=true;ok(u);}});
    auth.signInAnonymously().catch(function(e){console.warn('익명 로그인 실패',e);if(!done){done=true;no(e);}});
    setTimeout(function(){if(!done){done=true;no(new Error('timeout'));}},15000);
  });
  // 방문 기록: 이름 없이, 이 기기(익명 id)가 날짜별로 몇 번 들어왔는지만 notes/{id}/_v 에 셈
  ready.then(function(u){try{var day=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);var k='wv_'+day;if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1');rdb.ref('notes/'+u.uid+'/_v/'+day).transaction(function(n){return (n||0)+1;});}catch(e){}}).catch(function(){});
  var clean=function(v){return JSON.parse(JSON.stringify(v===undefined?null:v));};
  var snapDoc=function(id,v){return {id:id,exists:v!=null,data:function(){return v;}};};
  var list=function(v){v=v||{};return {docs:Object.keys(v).map(function(k){return snapDoc(k,v[k]);}),metadata:{fromCache:false}};};
  var db={
    collection:function(c){return {
      onSnapshot:function(next,err){var ref=rdb.ref(c);var h=function(s){next(list(s.val()));};ref.on('value',h,function(e){if(err)err(e);});return function(){ref.off('value',h);};},
      get:function(){return rdb.ref(c).get().then(function(s){return list(s.val());});}
    };},
    doc:function(p){var ref=rdb.ref(p);return {
      get:function(){return ref.get().then(function(s){return snapDoc(p.split('/').pop(),s.val());});},
      set:function(d){var v=clean(d);if(/^notes\//.test(p)&&v&&typeof v==='object'){return ref.child('_v').get().then(function(s){if(s.exists())v._v=s.val();return ref.set(v);},function(){return ref.set(v);});}return ref.set(v);},
      update:function(d){return ref.update(clean(d));},
      delete:function(){return ref.remove();}
    };}
  };
  var room=null;
  var makeRoom=function(uid){
    var meRef=rdb.ref('presence/'+uid),my={},handler=null,peers=[],off=0;
    meRef.onDisconnect().remove();
    rdb.ref('.info/serverTimeOffset').on('value',function(s){off=s.val()||0;});
    rdb.ref('.info/connected').on('value',function(s){if(s.val()===true){meRef.onDisconnect().remove();if(Object.keys(my).length)push();}});
    var push=function(){var v=clean(my);v._t=firebase.database.ServerValue.TIMESTAMP;return meRef.set(v);};
    var emit=function(){if(handler)try{handler({peers:peers,joined:[],left:[]});}catch(e){console.error(e);}};
    rdb.ref('presence').on('value',function(s){var v=s.val()||{},now=Date.now()+off;peers=Object.keys(v).filter(function(k){return k===uid||!v[k]._t||now-v[k]._t<180000;}).map(function(k){var pr=Object.assign({},v[k]);delete pr._t;return {peer:k,by:k,isMe:k===uid,kind:'viewer',guest:false,presence:pr};});
      if(!peers.some(function(p){return p.isMe;}))peers.unshift({peer:uid,by:uid,isMe:true,kind:'viewer',guest:false,presence:my});emit();});
    // 오래 가만히 있어도 사라지지 않게 1분마다 살아 있음 표시
    setInterval(function(){if(Object.keys(my).length)meRef.child('_t').set(firebase.database.ServerValue.TIMESTAMP);},60000);
    return {
      presence:function(patch){my=Object.assign({},my,patch||{});return push();},
      onPeers:function(h){handler=h;setTimeout(emit,0);return function(){handler=null;};},
      peers:function(){return peers;}
    };
  };
  window.claude={use:function(name){return ready.then(function(u){
    if(name==='db')return db;
    if(name==='user')return {id:async function(){return u.uid;},me:async function(){return {id:u.uid};},isOwner:async function(){return false;},canEdit:async function(){return false;},can:async function(){return null;},profiles:async function(){return {};}};
    if(name==='room'){if(!room)room=makeRoom(u.uid);return room;}
    return null;
  }).catch(function(){return null;});}};
})();
