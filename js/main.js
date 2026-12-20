/* Start the app (load this file last) */
if(sb){sb.auth.getSession().then(({data})=>{S.u=data.session?data.session.user:null;loadDb();render();ntUser();salUser()});sb.auth.onAuthStateChange((_,x)=>{S.u=x?x.user:null;setTimeout(ntUser);setTimeout(salUser)})}
render();
