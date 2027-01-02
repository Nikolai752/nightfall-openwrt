// Test entry point inside a disposable official OpenWrt root. No transport.
// Stock LuCI runtime, native helpers and the production ucode templates/handlers.
'use strict';
import Runtime from 'luci.runtime';
import { striptags, entityencode } from 'html';
import * as fs from 'fs';
if (ARGV[0] == 'render') {
	let system = loadfile('/usr/share/rpcd/ucode/nightfall-fixture-system')().system;
	let peer = ARGV[1];
	let env = { http:{
		getenv: k => ({REMOTE_ADDR:peer, SCRIPT_NAME:'/cgi-bin/luci', PATH_INFO:'/admin/status/overview', DOCUMENT_ROOT:'/www'})[k],
		prepare_content:()=>{}, write: print, closed:false
	}, ubus:{ call:(service,method)=> service=='system' ? system[method]?.call() : null },
	ctx:{request_path:['admin','status','overview'],path:['admin','status','overview']},
	config:{main:{},apply:{}}, version:{}, _:s=>s, striptags, entityencode,
	dispatcher:{ lang:'en',error500:die,build_url:(...p)=>'/cgi-bin/luci/'+join('/',p),
		lookup:()=>null,rollback_pending:()=>null,load_luabridge:()=>null } };
	let runtime=Runtime(env);
	runtime.render('themes/nightfall/sysauth',{duser:'root',fuser:null});
} else {
	let obj=loadfile('/usr/share/rpcd/ucode/nightfall-login')();
	let args=json(fs.stdin.read('all'));
	print(sprintf('%J', obj['nightfall.login'][ARGV[0]].call({args})));
}
