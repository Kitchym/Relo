/* Start the app (load this file last) */
if(sb){sb.auth.getSession().then(({data})=>{S.u=data.session?data.session.user:null;loadDb();render();ntUser();salUser()});sb.auth.onAuthStateChange((ev,x)=>{S.u=x?x.user:null;if(ev==='PASSWORD_RECOVERY')recStart();setTimeout(blkLoad);setTimeout(tmLoad);setTimeout(ntUser);setTimeout(salUser)})}
brLoad();shLoad();pgBoot();render();recBoot();
