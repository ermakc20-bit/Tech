/* Arduino Motor Shield v1 classroom timeline interpreter; no generated JS, eval, or hardware I/O. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ArduinoSim = api;
}(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const LIMITS = Object.freeze({ sourceChars: 40000, tokens: 10000, nesting: 64, steps: 12000, loopRepeats: 3, forRepeats: 256, durationMs: 20000, delayMs: 10000 });
  const TYPE = Object.freeze({
    int:[-32768,32767], unsigned:[0,65535], 'unsigned int':[0,65535],
    char:[-128,127], 'signed char':[-128,127], 'unsigned char':[0,255],
    short:[-32768,32767], 'unsigned short':[0,65535], 'signed int':[-32768,32767], signed:[-32768,32767],
    long:[-2147483648,2147483647], 'unsigned long':[0,4294967295], 'signed long':[-2147483648,2147483647],
    byte:[0,255], word:[0,65535],
    int8_t:[-128,127], uint8_t:[0,255], int16_t:[-32768,32767], uint16_t:[0,65535],
    int32_t:[-2147483648,2147483647], uint32_t:[0,4294967295], bool:[0,1], boolean:[0,1]
  });
  const DIRS = new Map([['FORWARD',1],['BACKWARD',2],['RELEASE',4],['true',1],['false',0]]);
  const FREQS = new Set(['MOTOR12_64KHZ','MOTOR12_8KHZ','MOTOR12_2KHZ','MOTOR12_1KHZ','MOTOR34_64KHZ','MOTOR34_8KHZ','MOTOR34_1KHZ']);
  const KEYWORDS = new Set(['const','void','if','else','for','while','do','return','break','continue','switch','case','default','static','volatile','class','struct','new','delete','AF_DCMotor','delay','signed','unsigned',...Object.keys(TYPE),...DIRS.keys(),...FREQS]);
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj,key);
  const position = (line,column) => ({line,column});
  class SketchError extends Error {
    constructor(token, message) {
      super(message);
      this.name='SketchError';
      this.line=token?.line || 1;
      this.column=token?.column || 1;
    }
  }
  const fail=(token,message)=>{throw new SketchError(token,message);};
  function scan(source){
    const ts=[]; let i=0,line=1,column=1,lineHasCode=false;
    const advance=()=>{
      const c=source[i++];
      if(c==='\r'){
        if(source[i]==='\n')i++;
        line++;column=1;lineHasCode=false;
      }else if(c==='\n'){line++;column=1;lineHasCode=false;}
      else column++;
      return c;
    };
    const push=(kind,value,loc,extra={})=>{
      if(ts.length>=LIMITS.tokens)fail(loc,'Слишком много элементов скетча.');
      ts.push({kind,value,...loc,...extra});
    };
    while(i<source.length){
      const c=source[i],next=source[i+1],loc=position(line,column);
      if(/\s/.test(c)){advance();continue;}
      if(c==='/'&&next==='/'){while(i<source.length&&!/[\r\n]/.test(source[i]))advance();continue;}
      if(c==='/'&&next==='*'){
        advance();advance();
        while(i<source.length&&!(source[i]==='*'&&source[i+1]==='/'))advance();
        if(i>=source.length)fail(loc,'Комментарий не закрыт: ожидается */.');
        advance();advance();continue;
      }
      if(c==='#'){
        if(lineHasCode)fail(loc,'Директива начинается с новой строки.');
        const start=i;
        while(i<source.length&&!/[\r\n]/.test(source[i]))advance();
        const raw=source.slice(start,i).replace(/\/\/.*$/,'').replace(/\/\*.*?\*\//g,' ').trim();
        if(/^#\s*include\s*(?:<\s*AFMotor\.h\s*>|"AFMotor\.h")$/.test(raw)){
          push('directive','include',loc);
        }else{
          const def=raw.match(/^#\s*define\s+([A-Za-z_][A-Za-z_0-9]*)\s+((?:0[xX][0-9a-fA-F]+|[0-9]+)[uUlL]{0,2})$/);
          if(!def)fail(loc,'Разрешены только #include <AFMotor.h> и #define ИМЯ ЦЕЛОЕ_ЧИСЛО.');
          push('directive','define',loc,{id:def[1],number:Number(def[2].replace(/[uUlL]+$/g,''))});
        }
        lineHasCode=true;continue;
      }
      lineHasCode=true;
      if(/[A-Za-z_]/.test(c)){
        let id=advance();
        while(i<source.length&&/[A-Za-z_0-9]/.test(source[i]))id+=advance();
        push('id',id,loc);continue;
      }
      if(/[0-9]/.test(c)){
        let num=advance();
        if(num==='0'&&i<source.length&&/[xX]/.test(source[i])){
          num+=advance();
          if(i>=source.length||!/[0-9a-fA-F]/.test(source[i]))fail(loc,'После 0x нужна шестнадцатеричная цифра.');
          while(i<source.length&&/[0-9a-fA-F]/.test(source[i]))num+=advance();
        }else{
          while(i<source.length&&/[0-9]/.test(source[i]))num+=advance();
          if(num.length>1&&num[0]==='0')fail(loc,'Числа с ведущим нулём не поддерживаются; используйте десятичную запись без нуля или 0x…');
        }
        let suffix='';
        while(i<source.length&&/[uUlL]/.test(source[i]))suffix+=advance();
        if(!/^(?:u?l?|lu)$/i.test(suffix) || (i<source.length&&/[A-Za-z_0-9.]/.test(source[i])))fail(loc,'Допустимы только целые литералы.');
        const value=Number(num);
        if(!Number.isSafeInteger(value)||value>4294967295)fail(loc,'Целое число вне диапазона 0…4 294 967 295.');
        push('number',value,loc);continue;
      }
      const two=c+(next||'');
      if(['++','--','+=','-=','*=','/=','%=','&&','||','==','!=','<=','>='].includes(two)){advance();advance();push('symbol',two,loc);continue;}
      if('(){};.,=+-*/%!<>'.includes(c)){advance();push('symbol',c,loc);continue;}
      fail(loc,'Символ «'+c+'» не поддерживается.');
    }
    ts.push({kind:'end',value:'<конец>',line,column});return ts;
  }
  function parse(tokens){
    let i=0,depth=0;
    const peek=()=>tokens[i];
    const current=(value)=>peek().value===value;
    const take=()=>tokens[i++];
    const accept=(value)=>current(value)?take():null;
    const expect=(value)=>{
      if(current(value))return take();
      if(value===';'){
        const before=tokens[i-1];
        fail(before&&before.line<peek().line?{line:before.line,column:before.column+String(before.value).length}:peek(),'Пропущена точка с запятой «;».');
      }
      fail(peek(),'Ожидалось «'+value+'», найдено «'+peek().value+'».');
    };
    const id=()=>{
      if(peek().kind!=='id'||KEYWORDS.has(peek().value))fail(peek(),'Ожидалось допустимое имя переменной, мотора или функции.');
      return take();
    };
    const nested=(fn)=>{
      if(++depth>LIMITS.nesting)fail(peek(),'Слишком глубокая вложенность скетча.');
      try{return fn();}finally{depth--;}
    };
    const typeStart=()=>has(TYPE,peek().value)||current('const')||current('signed')||current('unsigned');
    const readType=()=>{
      const isConst=!!accept('const'), token=take();
      let name=token.value;
      if((name==='unsigned'||name==='signed')&&['int','long','short','char'].includes(peek().value))name+=' '+take().value;
      if(name==='signed short')name='short';
      if(name==='long'&&current('int'))take();
      if((name==='unsigned long'||name==='signed long'||name==='unsigned short'||name==='short')&&current('int'))take();
      if(!has(TYPE,name))fail(token,'Тип «'+name+'» не поддерживается.');
      return {type:name,isConst,token};
    };
    const powers=new Map([['||',1],['&&',2],['==',3],['!=',3],['<',4],['>',4],['<=',4],['>=',4],['+',5],['-',5],['*',6],['/',6],['%',6]]);
    function expression(min=1){
      return nested(()=>{
        const token=take();
        let a;
        if(token.kind==='number')a={kind:'literal',token,value:token.value};
        else if(token.kind==='id')a={kind:'ref',token,name:token.value};
        else if(token.value==='('){a=expression();expect(')');}
        else if(['+','-','!'].includes(token.value))a={kind:'unary',token,a:expression(7)};
        else fail(token,'Ожидалось целое выражение.');
        while(powers.has(peek().value)&&powers.get(peek().value)>=min){
          const op=take(),b=expression(powers.get(op.value)+1);
          a={kind:'binary',token:op,a,b};
        }
        return a;
      });
    }
    function args(){
      const parsed=[];
      expect('(');
      if(!current(')')){
        do {
          if(parsed.length>=16)fail(peek(),'Слишком много аргументов.');
          parsed.push(expression());
        }while(accept(','));
      }
      expect(')');return parsed;
    }
    function declaration(end=true){
      const spec=readType(), token=id();
      let value=null;
      if(accept('='))value=expression();
      else if(spec.isConst)fail(token,'Константе нужно начальное значение.');
      if(end)expect(';');
      return {kind:'var',...spec,token,name:token.value,value};
    }
    function simple(end=true){
      const prefix=accept('++')||accept('--');
      const token=peek();
      if(token.kind!=='id')fail(token,'Ожидалась команда мотора, delay(), вызов функции или присваивание.');
      const name=take().value;
      let s;
      if(prefix)s={kind:'assign',token,op:prefix.value,name,value:null};
      else if(accept('.')){
        const method=id();
        s={kind:'method',token,name,method,args:args()};
      }else if(current('('))s={kind:'call',token,name,args:args()};
      else {
        const op=take();
        if(!['=','+=','-=','*=','/=','%=','++','--'].includes(op.value))fail(op,'Разрешены вызов, присваивание или увеличение/уменьшение на 1.');
        s={kind:'assign',token,name,op:op.value,value:/^(?:\+\+|--)$/.test(op.value)?null:expression()};
      }
      if(end)expect(';');
      return s;
    }
    function block(){
      return nested(()=>{
        const token=expect('{'), body=[];
        while(!current('}')){
          if(peek().kind==='end')fail(peek(),'Блок не закрыт: ожидается «}».');
          body.push(stmt());
        }
        take(); return {kind:'block',token,body};
      });
    }
    function stmt(){
      return nested(()=>{
        const token=peek();
        if(current('{'))return block();
        if(accept(';'))return {kind:'empty',token};
        if(accept('if')){
          expect('(');const test=expression();expect(')');
          const yes=stmt(),no=accept('else')?stmt():null;
          return {kind:'if',token,test,yes,no};
        }
        if(accept('for')){
          expect('(');
          const init=current(';')?null:typeStart()?declaration(false):simple(false);
          expect(';');const test=current(';')?null:expression();expect(';');
          const step=current(')')?null:simple(false);
          expect(')');
          if(!test)fail(token,'Циклу for нужно условие окончания.');
          if(step && step.kind!=='assign')fail(step.token,'Третий элемент for должен изменять счётчик.');
          return {kind:'for',token,init,test,step,body:stmt()};
        }
        if(accept('return')){expect(';');return {kind:'return',token};}
        if(accept('break')){expect(';');return {kind:'break',token};}
        if(accept('continue')){expect(';');return {kind:'continue',token};}
        if(['while','do','switch','static','volatile'].includes(token.value))fail(token,'Конструкция «'+token.value+'» не поддерживается; для повторов используйте for или loop().');
        if(typeStart())return declaration();
        return simple();
      });
    }
    const program=[];
    while(peek().kind!=='end'){
      const token=peek();
      if(token.kind==='directive'){
        take();
        if(token.value==='define'){
          if(KEYWORDS.has(token.id)||!Number.isSafeInteger(token.number)||token.number<0||token.number>4294967295)fail(token,'Неверная числовая константа #define.');
          program.push({kind:'var',name:token.id,token,type:'unsigned long',isConst:true,value:{kind:'literal',token,value:token.number}});
        }
        continue;
      }
      if(accept('void')){
        const name=id(),params=[];
        expect('(');
        if(!current(')')){
          if(current('void'))take();
          else do{
            if(params.length>=16)fail(peek(),'Слишком много параметров.');
            const spec=readType(),param=id();
            params.push({...spec,token:param,name:param.value});
          }while(accept(','));
        }
        expect(')');
        if(accept(';'))program.push({kind:'prototype',token:name,name:name.value,params});
        else program.push({kind:'function',token:name,name:name.value,params,body:block()});
        continue;
      }
      if(accept('AF_DCMotor')){
        const name=id(), parsed=args();
        if(parsed.length<1||parsed.length>2)fail(name,'AF_DCMotor требует канал, а вторым аргументом принимает частоту ШИМ.');
        if(parsed[1]&&(parsed[1].kind!=='ref'||!FREQS.has(parsed[1].name)))fail(parsed[1].token,'Второй аргумент должен быть константой частоты AFMotor.');
        expect(';');program.push({kind:'motor',token:name,name:name.value,channel:parsed[0]});
        continue;
      }
      if(typeStart()){program.push(declaration());continue;}
      fail(token,'На верхнем уровне доступны константы, AF_DCMotor и функции void.');
    }
    return {program,end:peek()};
  }


  class Scope {
    constructor(parent=null){this.parent=parent;this.map=new Map();}
    add(name,data,token){
      if(this.map.has(name))fail(token,'Имя «'+name+'» уже объявлено в этой области.');
      this.map.set(name,data);
    }
    get(name){return this.map.has(name)?this.map.get(name):this.parent?.get(name);}
  }
  function validate(ast){
    const globals=new Scope(), funcs=new Map(), prototypes=new Map(), definedMotors=[];
    const dup=(n,t)=>fail(t,'Имя «'+n+'» уже используется.');
    for(const node of ast.program){
      if(node.kind==='prototype'){
        if(prototypes.has(node.name)){
          const p=prototypes.get(node.name);
          if(p.params.map(x=>x.type).join(',')!==node.params.map(x=>x.type).join(','))dup(node.name,node.token);
        }else prototypes.set(node.name,node);
      }else if(node.kind==='function'){
        if(funcs.has(node.name)||globals.map.has(node.name))dup(node.name,node.token);
        funcs.set(node.name,node);
      }else{
        if(funcs.has(node.name))dup(node.name,node.token);
        globals.add(node.name,{kind:node.kind,isConst:node.isConst},node.token);
      }
    }
    for(const [name,node] of prototypes){
      const real=funcs.get(name);
      if(!real)fail(node.token,'У функции «'+name+'» нет тела.');
      if(real.params.map(p=>p.type).join(',')!==node.params.map(p=>p.type).join(','))fail(node.token,'Объявление функции «'+name+'» не совпадает с её определением.');
    }
    for(const name of ['setup','loop']){
      const f=funcs.get(name);
      if(!f)fail(ast.end,'Нужна функция void '+name+'().');
      if(f.params.length)fail(f.token,'Функция '+name+'() не должна иметь параметров.');
    }
    function expr(n,s,d=0){
      if(d>LIMITS.nesting)fail(n.token,'Слишком сложное выражение.');
      if(n.kind==='ref'&&!DIRS.has(n.name)){
        const sym=s.get(n.name);
        if(!sym)fail(n.token,'Неизвестная переменная или константа «'+n.name+'».');
        if(sym.kind!=='var')fail(n.token,'«'+n.name+'» — мотор, не число.');
      }
      if(n.a)expr(n.a,s,d+1);
      if(n.b)expr(n.b,s,d+1);
    }
    const graph=new Map();
    function visit(n,s,current,forDepth){
      const val=(v)=>{if(v)expr(v,s);};
      switch(n.kind){
        case 'block': {const nested=new Scope(s);for(const q of n.body)visit(q,nested,current,forDepth);break;}
        case 'var': val(n.value);s.add(n.name,{kind:'var',isConst:n.isConst},n.token);break;
        case 'assign': {
          const v=s.get(n.name);
          if(!v||v.kind!=='var')fail(n.token,'Неизвестная переменная «'+n.name+'».');
          if(v.isConst)fail(n.token,'Константу «'+n.name+'» нельзя менять.');
          val(n.value);break;
        }
        case 'method': {
          const motor=s.get(n.name);
          if(!motor||motor.kind!=='motor')fail(n.token,'Неизвестный мотор «'+n.name+'».');
          if(!['setSpeed','run'].includes(n.method.value))fail(n.method,'У AF_DCMotor поддерживаются только setSpeed() и run().');
          if(n.args.length!==1)fail(n.method,'Метод '+n.method.value+'() ожидает один аргумент.');
          val(n.args[0]);break;
        }
        case 'call': {
          if(n.name==='delay'){
            if(n.args.length!==1)fail(n.token,'delay() ожидает одно значение в миллисекундах.');
          }else{
            const f=funcs.get(n.name);
            if(!f||s.get(n.name))fail(n.token,'Неизвестная функция «'+n.name+'».');
            if(n.name==='setup'||n.name==='loop')fail(n.token,'setup() и loop() запускает симулятор; не вызывайте их из скетча.');
            if(n.args.length!==f.params.length)fail(n.token,'У функции «'+n.name+'» ожидается аргументов: '+f.params.length+'.');
            graph.get(current).push({name:n.name,token:n.token});
          }
          n.args.forEach(val);break;
        }
        case 'if':val(n.test);visit(n.yes,new Scope(s),current,forDepth);if(n.no)visit(n.no,new Scope(s),current,forDepth);break;
        case 'for': {
          const ns=new Scope(s);
          if(n.init)visit(n.init,ns,current,forDepth);
          expr(n.test,ns);
          if(n.step)visit(n.step,ns,current,forDepth);
          visit(n.body,new Scope(ns),current,forDepth+1);
          break;
        }
        case 'break':case 'continue': if(!forDepth)fail(n.token,'«'+n.kind+'» доступен только внутри for.');break;
        case 'return':case 'empty':break;
        default:fail(n.token,'Неизвестный оператор.');
      }
    }
    const declared=new Scope();
    for(const node of ast.program){
      if(node.kind==='var'&&node.value)expr(node.value,declared);
      if(node.kind==='motor'){expr(node.channel,declared);definedMotors.push(node);}
      if(node.kind==='var'||node.kind==='motor')declared.add(node.name,globals.get(node.name),node.token);
    }
    for(const [name,fn] of funcs){
      graph.set(name,[]);
      const local=new Scope(globals);
      for(const p of fn.params)local.add(p.name,{kind:'var',isConst:p.isConst},p.token);
      for(const s of fn.body.body)visit(s,local,name,0);
    }
    const finished=new Set(), active=new Set();
    function checkGraph(name,token,depth){
      if(depth>32)fail(token,'Слишком глубокая цепочка вызовов.');
      if(active.has(name))fail(token,'Рекурсивный вызов «'+name+'» не поддерживается.');
      if(finished.has(name))return;
      active.add(name);
      for(const call of graph.get(name))checkGraph(call.name,call.token,depth+1);
      active.delete(name);finished.add(name);
    }
    for(const [name,f] of funcs)checkGraph(name,f.token,0);
    return funcs;
  }
  function interpret(ast,funcs){
    const whole=new Scope(), motors=new Map();
    const events=[{t:0,m1:0,m3:0}];
    let time=0,steps=0,cutoff=false,callDepth=0;
    const RETURN=Symbol('return'),BREAK=Symbol('break'),CONTINUE=Symbol('continue');
    function spend(tok){
      if(++steps>LIMITS.steps)fail(tok,'Слишком много операций. Уменьшите число повторов или длину скетча.');
    }
    function int(value,token){
      if(!Number.isSafeInteger(value)||Math.abs(value)>4294967295)fail(token,'Переполнение целого выражения.');
      return value;
    }
    function calc(op,a,b,token){
      switch(op){
        case '+':return int(a+b,token);
        case '-':return int(a-b,token);
        case '*':return int(a*b,token);
        case '/':if(!b)fail(token,'Деление на ноль.');return Math.trunc(a/b);
        case '%':if(!b)fail(token,'Деление на ноль.');return a%b;
        case '<':return +(a<b);
        case '>':return +(a>b);
        case '<=':return +(a<=b);
        case '>=':return +(a>=b);
        case '==':return +(a===b);
        case '!=':return +(a!==b);
        default:fail(token,'Неизвестный оператор.');
      }
    }
    function evalExpr(n,scope){
      spend(n.token);
      switch(n.kind){
        case 'literal':return n.value;
        case 'ref': {
          if(DIRS.has(n.name))return DIRS.get(n.name);
          const v=scope.get(n.name);
          if(!v||v.value===undefined)fail(n.token,'Переменная «'+n.name+'» ещё не получила значение.');
          return v.value;
        }
        case 'unary':{const a=evalExpr(n.a,scope);return n.token.value==='!'?+!a:n.token.value==='-'?int(-a,n.token):a;}
        case 'binary':{
          const a=evalExpr(n.a,scope),op=n.token.value;
          if(op==='&&')return a?+!!evalExpr(n.b,scope):0;
          if(op==='||')return a?1:+!!evalExpr(n.b,scope);
          return calc(op,a,evalExpr(n.b,scope),n.token);
        }
        default:fail(n.token,'Ожидалось выражение.');
      }
    }
    function cast(value,type,token){
      if(type==='bool'||type==='boolean')return +!!value;
      const [min,max]=TYPE[type];
      if(!Number.isSafeInteger(value)||value<min||value>max)fail(token,'Значение вне диапазона '+type+': '+min+'…'+max+'.');
      return value;
    }
    function declare(v,scope,isGlobal=false){
      const value=v.value!==null?cast(evalExpr(v.value,scope),v.type,v.token):isGlobal?0:undefined;
      scope.add(v.name,{kind:'var',isConst:v.isConst,type:v.type,value},v.token);
    }
    const motorValue=port=>{
      const m=motors.get(port);
      return !m||!m.pwm||m.dir===4?0:m.dir===1?m.pwm:-m.pwm;
    };
    function snapshot(){
      const e={t:time,m1:motorValue(1),m3:motorValue(3)};
      const last=events[events.length-1],prev=events[events.length-2];
      if(last.t===e.t){
        if(prev&&prev.m1===e.m1&&prev.m3===e.m3)events.pop();
        else events[events.length-1]=e;
      }else if(last.m1!==e.m1||last.m3!==e.m3)events.push(e);
    }
    function submitDelay(n,token){
      if(n<0||n>LIMITS.delayMs)fail(token,'delay(): допустимо 0…'+LIMITS.delayMs+' мс за один вызов.');
      if(time+n>=LIMITS.durationMs){
        time=LIMITS.durationMs;cutoff=true;
        for(const m of motors.values())m.dir=4;
        snapshot();
      }else time+=n;
    }
    function invoke(fn,values){
      if(++callDepth>32)fail(fn.token,'Слишком глубокая цепочка вызовов.');
      try {
        const scope=new Scope(whole);
        fn.params.forEach((p,i)=>scope.add(p.name,{kind:'var',type:p.type,isConst:p.isConst,value:cast(values[i],p.type,p.token)},p.token));
        for(const n of fn.body.body){if(cutoff || run(n,scope)===RETURN)break;}
      }finally{callDepth--;}
    }
    function run(n,s){
      if(cutoff)return;
      spend(n.token);
      const value=v=>evalExpr(v,s);
      switch(n.kind){
        case 'empty':return;
        case 'block':{
          const local=new Scope(s);
          for(const q of n.body){const action=run(q,local);if(action||cutoff)return action;}
          return;
        }
        case 'var':declare(n,s);return;
        case 'assign':{
          const v=s.get(n.name);
          let out;
          if(n.op==='=')out=value(n.value);
          else{
            if(v.value===undefined)fail(n.token,'Переменная «'+n.name+'» ещё не получила значение.');
            out=n.op==='++'?int(v.value+1,n.token):n.op==='--'?int(v.value-1,n.token):calc(n.op[0],v.value,value(n.value),n.token);
          }
          v.value=cast(out,v.type,n.token);return;
        }
        case 'if':{
          const branch=value(n.test)?n.yes:n.no;
          return branch?run(branch,new Scope(s)):undefined;
        }
        case 'for':{
          const ns=new Scope(s);
          if(n.init)run(n.init,ns);
          let iterations=0;
          while(!cutoff&&evalExpr(n.test,ns)){
            if(++iterations>LIMITS.forRepeats)fail(n.token,'Цикл for превышает '+LIMITS.forRepeats+' повторов; проверьте условие и счётчик.');
            const action=run(n.body,new Scope(ns));
            if(action===RETURN)return RETURN;
            if(action===BREAK)break;
            if(!cutoff&&n.step)run(n.step,ns);
          }
          return;
        }
        case 'method':{
          const m=s.get(n.name);
          const v=value(n.args[0]);
          if(n.method.value==='setSpeed'){
            if(v<0||v>255)fail(n.args[0].token,'setSpeed(): PWM должен быть в диапазоне 0…255.');
            m.pwm=v;
          }else{
            if(![1,2,4].includes(v))fail(n.args[0].token,'run(): выберите FORWARD, BACKWARD или RELEASE.');
            m.dir=v;
          }
          snapshot();return;
        }
        case 'call':{
          if(n.name==='delay')submitDelay(value(n.args[0]),n.args[0].token);
          else invoke(funcs.get(n.name),n.args.map(value));
          return;
        }
        case 'break':return BREAK;
        case 'continue':return CONTINUE;
        case 'return':return RETURN;
        default:fail(n.token,'Неизвестный оператор.');
      }
    }
    for(const n of ast.program){
      if(n.kind==='var')declare(n,whole,true);
      if(n.kind==='motor'){
        const port=evalExpr(n.channel,whole);
        if(port!==1&&port!==3)fail(n.channel.token,'Доступны только моторные каналы M1 и M3.');
        if(motors.has(port))fail(n.channel.token,'Канал M'+port+' уже занят другим объектом.');
        const m={kind:'motor',port,pwm:0,dir:4};whole.add(n.name,m,n.token);motors.set(port,m);
      }
    }
    invoke(funcs.get('setup'),[]);
    for(let i=0;i<LIMITS.loopRepeats&&!cutoff;i++){
      const before=time;invoke(funcs.get('loop'),[]);
      if(time===before)break;
    }
    return {events,durationMs:time};
  }
  function compile(code){
    if(typeof code!=='string')fail(null,'Скетч должен быть текстом.');
    if(code.length>LIMITS.sourceChars)fail(null,'Скетч длиннее '+LIMITS.sourceChars+' знаков.');
    const ast=parse(scan(code));
    return interpret(ast,validate(ast));
  }
  return Object.freeze({compile,SketchError,limits:LIMITS});
}));

