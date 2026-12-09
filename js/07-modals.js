// js/07-modals.js
// Command Palette, Quick Dropdown, TaskModal с подтверждённым автосохранением и live-слиянием

var el = React.createElement;

/* ================= COMMAND PALETTE ================= */
function CommandPalette(props){
  var tasks=props.tasks, channels=props.channels, projects=props.projects,
      onSelect=props.onSelect, onClose=props.onClose;
  var s1=useState(''), q=s1[0], setQ=s1[1];
  var inputRef=useRef(null);

  useEffect(function(){
    if(inputRef.current) inputRef.current.focus();
  },[]);

  useEffect(function(){
    var h=function(e){ if(e.key==='Escape') onClose(); };
    window.addEventListener('keydown',h);
    return function(){ window.removeEventListener('keydown',h); };
  },[onClose]);

  var items=[];
  tasks.forEach(function(t){
    if(q.trim()==='' || t.title.toLowerCase().includes(q.toLowerCase())){
      items.push({kind:'task',id:t.id,label:t.title,sub:(channels[t.ch]||{}).label||'—',color:(channels[t.ch]||{}).c||'#98A29B'});
    }
  });
  Object.entries(projects).forEach(function(e){
    if(!e[1].archived && (q.trim()==='' || e[1].name.toLowerCase().includes(q.toLowerCase()))){
      items.push({kind:'project',id:e[0],label:e[1].name,sub:'Проект',color:e[1].c});
    }
  });
  Object.entries(channels).forEach(function(e){
    if(q.trim()==='' || e[1].label.toLowerCase().includes(q.toLowerCase())){
      items.push({kind:'channel',id:e[0],label:e[1].label,sub:'Команда',color:e[1].c});
    }
  });

  return el('div',{className:'overlay',style:{alignItems:'flex-start',paddingTop:'10vh'},
    onMouseDown:function(e){if(e.target===e.currentTarget)onClose();}},
    el('div',{className:'cmd',onClick:function(e){e.stopPropagation();}},
      el('div',{className:'cmd-in'},
        el(Icon,{d:IC.search,size:16}),
        el('input',{ref:inputRef,placeholder:'Поиск задач, проектов, команд...',
          value:q,onChange:function(e){setQ(e.target.value);}}),
        el('span',{style:{fontSize:10,padding:'2px 6px',background:'var(--soft)',borderRadius:4}},'ESC')
      ),
      el('div',{className:'cmd-list'},
        items.length===0 && el('div',{style:{padding:20,textAlign:'center',color:'var(--mut)'}},'Ничего не найдено'),
        items.slice(0,20).map(function(item){
          return el('div',{key:item.kind+item.id,className:'cmd-item',
            onClick:function(){onSelect(item);}},
            el('div',{className:'ci-ic',style:{background:item.color}},
              item.kind==='task' ? el(Icon,{d:IC.board,size:14}) :
              item.kind==='project' ? el(Icon,{d:IC.target,size:14}) :
              el(Icon,{d:IC.board,size:14})
            ),
            el('span',{className:'ci-t'},item.label),
            el('span',{className:'ci-s'},item.sub)
          );
        })
      )
    )
  );
}

/* ================= QUICK DROPDOWN ================= */
function QuickDropdown(props){
  var target=props.target, options=props.options, currentValue=props.currentValue,
      onSelect=props.onSelect, onClose=props.onClose;
  var ref=useRef(null);
  var st=useState(null), pos=st[0], setPos=st[1];
  useEffect(function(){
    var h=function(e){
      if(ref.current&&!ref.current.contains(e.target)&&target&&!target.contains(e.target)) onClose();
    };
    var tid=setTimeout(function(){document.addEventListener('mousedown',h);},100);
    return function(){clearTimeout(tid);document.removeEventListener('mousedown',h);};
  },[onClose,target]);
  var measure=function(){
    if(!target||!ref.current) return;
    var r=target.getBoundingClientRect();
    if(r.width===0&&r.height===0){ onClose(); return; }
    var ph=ref.current.offsetHeight;
    var top=r.bottom+6;
    if(top+ph>window.innerHeight-8) top=Math.max(8, r.top-ph-6);
    var left=Math.max(8, Math.min(r.left, window.innerWidth-260-12));
    setPos({top:top,left:left});
  };
  useLayoutEffect(function(){
    measure();
    window.addEventListener('scroll',measure,true);
    window.addEventListener('resize',measure);
    return function(){
      window.removeEventListener('scroll',measure,true);
      window.removeEventListener('resize',measure);
    };
  },[target]);
  if(!target) return null;
  return el('div',{ref:ref,className:'qdd',
    style:{position:'fixed',zIndex:70,visibility:pos?'visible':'hidden',
      left:(pos?pos.left:0)+'px',top:(pos?pos.top:0)+'px',
      minWidth:'180px',maxWidth:'260px',maxHeight:'70vh',overflowY:'auto'}},
    options.map(function(o){
      return el('button',{key:String(o.value),className:o.value===currentValue?'on':'',
        onClick:function(){onSelect(o.value);onClose();}},
        o.color&&el('span',{className:'dot',style:{background:o.color}}),
        el('span',{style:{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},o.label)
      );
    })
  );
}

/* ================= ХЕЛПЕР КЛОНИРОВАНИЯ ЗАДАЧИ ================= */
function cloneModalTask(t){
  if(!t) return null;
  var n=normTask(t,true);
  return Object.assign({},n,{
    sub:(n.sub||[]).map(function(s){return Object.assign({},s);}),
    coms:(n.coms||[]).map(function(c){return Object.assign({},c);}),
    types:(n.types||[]).slice(),
    attachments:(n.attachments||[]).map(function(a){return Object.assign({},a);})
  });
}

/* ================= TASK MODAL ================= */
function TaskModal(props){
  var init=props.init, live=props.live, defaultBoard=props.defaultBoard, defaultCol=props.defaultCol,
      defaultDue=props.defaultDue, onClose=props.onClose, onDelete=props.onDelete,
      createType=props.createType, onAutoSave=props.onAutoSave, onCreate=props.onCreate,
      maintenance=!!props.maintenance;
  var ctx=useCtx();
  var channels=ctx.channels, members=ctx.members, me=ctx.me, now=ctx.now,
      toggleTimer=ctx.toggleTimer, resetTimer=ctx.resetTimer,
      projects=ctx.projects, taskTypes=ctx.taskTypes;

  var firstCh=Object.keys(channels)[0]||null;
  var firstWho=Object.keys(members)[0]||null;
  var firstProject=Object.keys(projects).find(function(k){return !projects[k].archived;})||null;

  var initialSnap=useRef(null);
  if(initialSnap.current===null){
    if(init){
      initialSnap.current=cloneModalTask(init);
    } else {
      initialSnap.current={
        id:null, board:defaultBoard||'main',
        col:defaultCol||colsOf(defaultBoard||'main')[0].id,
        prevCol:null, title:'', desc:'', ch:firstCh, who:firstWho, pr:'mid',
        due:defaultDue||iso(addDays(3)), sub:[], coms:[], types:[], attachments:[],
        repeat:'none', time:null, project:firstProject, pinned:false, fav:false
      };
    }
  }

  var sF=useState(function(){return cloneModalTask(initialSnap.current)||initialSnap.current;}), f=sF[0], setF=sF[1];
  var sCom=useState(''), comText=sCom[0], setComText=sCom[1];
  var sTT=useState(''), ttInput=sTT[0], setTtInput=sTT[1];
  var sTTC=useState('#2E6BFF'), ttColor=sTTC[0], setTtColor=sTTC[1];
  var sTTO=useState(false), ttOpen=sTTO[0], setTtOpen=sTTO[1];
  var sSave=useState({status:init?'idle':'new',msg:''}), saveState=sSave[0], setSaveState=sSave[1];
  var ttRef=useRef(null);

  var fRef=useRef(f); fRef.current=f;
  var confirmedRef=useRef(init?cloneModalTask(init):null);
  var prevLiveRef=useRef(live?cloneModalTask(live):(init?cloneModalTask(init):null));
  var autoRef=useRef(onAutoSave); autoRef.current=onAutoSave;
  var createRef=useRef(onCreate); createRef.current=onCreate;
  var saveTimer=useRef(null);
  var mounted=useRef(false);
  var isMountedRef=useRef(true);
  var deletedRef=useRef(false);
  var extDeletedRef=useRef(false);
  var savingRef=useRef(false);
  var queuedRef=useRef(false);
  var skipNextDebounceRef=useRef(false);

  var set=function(k,v){
    if(extDeletedRef.current||maintenance) return;
    setF(function(s){var o=Object.assign({},s);o[k]=v;return o;});
  };

  useEffect(function(){
    var h=function(e){if(e.key==='Escape'&&!window.__potokLightboxOpen)onClose();};
    window.addEventListener('keydown',h);
    return function(){window.removeEventListener('keydown',h);};
  },[onClose]);

  useEffect(function(){
    var h=function(e){
      if(ttRef.current && !ttRef.current.contains(e.target)) setTtOpen(false);
    };
    document.addEventListener('mousedown',h);
    return function(){document.removeEventListener('mousedown',h);};
  },[]);

  // Live-слияние удалённых правок коллег + обнаружение удаления задачи
  useEffect(function(){
    if(deletedRef.current) return;
    var activeId=confirmedRef.current&&confirmedRef.current.id;
    if(activeId && !live){
      extDeletedRef.current=true;
      setSaveState({status:'deleted',msg:'Задача была удалена другим сотрудником'});
      return;
    }
    if(!live) return;
    var prev=prevLiveRef.current;
    var nextLive=cloneModalTask(live);
    prevLiveRef.current=nextLive;
    if(!prev || prev.id!==nextLive.id) return;
    if(!confirmedRef.current || confirmedRef.current.id!==nextLive.id) return;

    var curF=fRef.current;
    var conf=confirmedRef.current;
    var nextF=cloneModalTask(curF);
    var nextConf=cloneModalTask(conf);
    var changedF=false;

    // 1. Скалярные поля
    TASK_SCALAR_FIELDS.forEach(function(k){
      var pv=prev[k]===undefined?null:prev[k];
      var nv=nextLive[k]===undefined?null:nextLive[k];
      if(pv!==nv){
        var fv=curF[k]===undefined?null:curF[k];
        var cv=conf[k]===undefined?null:conf[k];
        nextConf[k]=nv;
        if(fv===cv){
          nextF[k]=nv;
          changedF=true;
        }
      }
    });

    // 2. Подзадачи по ID
    var prevSubMap={}, liveSubMap={};
    (prev.sub||[]).forEach(function(s){prevSubMap[s.id]=s;});
    (nextLive.sub||[]).forEach(function(s){liveSubMap[s.id]=s;});
    Object.keys(liveSubMap).forEach(function(sid){
      var ls=liveSubMap[sid], ps=prevSubMap[sid];
      if(!ps){
        if(!nextConf.sub.some(function(x){return x.id===sid;})) nextConf.sub.push(Object.assign({},ls));
        if(!nextF.sub.some(function(x){return x.id===sid;})){ nextF.sub.push(Object.assign({},ls)); changedF=true; }
      } else if(ps.t!==ls.t || !!ps.done!==!!ls.done || ps.order!==ls.order){
        var cSub=nextConf.sub.find(function(x){return x.id===sid;});
        var fSub=nextF.sub.find(function(x){return x.id===sid;});
        if(cSub){
          if(fSub){
            if(ps.t!==ls.t && fSub.t===cSub.t){ fSub.t=ls.t; changedF=true; }
            if(!!ps.done!==!!ls.done && !!fSub.done===!!cSub.done){ fSub.done=!!ls.done; changedF=true; }
            if(ps.order!==ls.order && fSub.order===cSub.order){ fSub.order=ls.order; changedF=true; }
          }
          cSub.t=ls.t; cSub.done=!!ls.done; cSub.order=ls.order;
        }
      }
    });
    Object.keys(prevSubMap).forEach(function(sid){
      if(!liveSubMap[sid]){
        nextConf.sub=nextConf.sub.filter(function(x){return x.id!==sid;});
        var before=nextF.sub.length;
        nextF.sub=nextF.sub.filter(function(x){return x.id!==sid;});
        if(nextF.sub.length!==before) changedF=true;
      }
    });

    // 3. Комментарии по ID
    var prevComMap={}, liveComMap={};
    (prev.coms||[]).forEach(function(c){prevComMap[c.id]=c;});
    (nextLive.coms||[]).forEach(function(c){liveComMap[c.id]=c;});
    Object.keys(liveComMap).forEach(function(cid){
      if(!prevComMap[cid]){
        var lc=liveComMap[cid];
        if(!nextConf.coms.some(function(x){return x.id===cid;})) nextConf.coms.push(Object.assign({},lc));
        if(!nextF.coms.some(function(x){return x.id===cid;})){ nextF.coms.push(Object.assign({},lc)); changedF=true; }
      }
    });
    Object.keys(prevComMap).forEach(function(cid){
      if(!liveComMap[cid]){
        nextConf.coms=nextConf.coms.filter(function(x){return x.id!==cid;});
        var beforeC=nextF.coms.length;
        nextF.coms=nextF.coms.filter(function(x){return x.id!==cid;});
        if(nextF.coms.length!==beforeC) changedF=true;
      }
    });
    nextConf.coms.sort(function(a,b){return (a.ts-b.ts)||String(a.id).localeCompare(String(b.id));});
    nextF.coms.sort(function(a,b){return (a.ts-b.ts)||String(a.id).localeCompare(String(b.id));});

    // 4. Вложения по ID
    var prevAttMap={}, liveAttMap={};
    (prev.attachments||[]).forEach(function(a){prevAttMap[a.id]=a;});
    (nextLive.attachments||[]).forEach(function(a){liveAttMap[a.id]=a;});
    Object.keys(liveAttMap).forEach(function(aid){
      if(!prevAttMap[aid]){
        var la=liveAttMap[aid];
        if(!nextConf.attachments.some(function(x){return x.id===aid;})) nextConf.attachments.push(Object.assign({},la));
        if(!nextF.attachments.some(function(x){return x.id===aid;})){ nextF.attachments.push(Object.assign({},la)); changedF=true; }
      }
    });
    Object.keys(prevAttMap).forEach(function(aid){
      if(!liveAttMap[aid]){
        nextConf.attachments=nextConf.attachments.filter(function(x){return x.id!==aid;});
        var beforeA=nextF.attachments.length;
        nextF.attachments=nextF.attachments.filter(function(x){return x.id!==aid;});
        if(nextF.attachments.length!==beforeA) changedF=true;
      }
    });
    nextConf.attachments.sort(function(a,b){return (a.ts-b.ts)||String(a.id).localeCompare(String(b.id));});
    nextF.attachments.sort(function(a,b){return (a.ts-b.ts)||String(a.id).localeCompare(String(b.id));});

    // 5. Типы задач по ID
    var prevT={}, liveT={};
    (prev.types||[]).forEach(function(tid){prevT[tid]=true;});
    (nextLive.types||[]).forEach(function(tid){liveT[tid]=true;});
    Object.keys(liveT).forEach(function(tid){
      if(!prevT[tid]){
        if(nextConf.types.indexOf(tid)===-1) nextConf.types.push(tid);
        if(nextF.types.indexOf(tid)===-1){ nextF.types.push(tid); changedF=true; }
      }
    });
    Object.keys(prevT).forEach(function(tid){
      if(!liveT[tid]){
        nextConf.types=nextConf.types.filter(function(x){return x!==tid;});
        var beforeT=nextF.types.length;
        nextF.types=nextF.types.filter(function(x){return x!==tid;});
        if(nextF.types.length!==beforeT) changedF=true;
      }
    });

    confirmedRef.current=nextConf;
    if(changedF){
      skipNextDebounceRef.current=true;
      fRef.current=nextF;
      setF(nextF);
    }
  },[live]);

  // Подтверждённое сохранение в Firebase (не двигает confirmedRef до успеха Promise)
  var flushSave=function(allowSetState){
    if(deletedRef.current || extDeletedRef.current || maintenance) return Promise.resolve();
    var cur=fRef.current;
    if(!cur || !cur.title.trim()) return Promise.resolve();

    if(savingRef.current){
      queuedRef.current=true;
      return Promise.resolve();
    }

    // 1. Первичное создание новой задачи
    if(!cur.id){
      savingRef.current=true;
      queuedRef.current=false;
      if(allowSetState && isMountedRef.current) setSaveState({status:'saving',msg:'Создание…'});
      var draftSnap=cloneModalTask(cur)||Object.assign({},cur);
      return Promise.resolve(createRef.current(draftSnap)).then(function(created){
        savingRef.current=false;
        if(!created || !created.id) return;
        var normCreated=cloneModalTask(created);
        confirmedRef.current=normCreated;
        prevLiveRef.current=normCreated;
        fRef.current=Object.assign({},fRef.current,{id:normCreated.id});
        if(allowSetState && isMountedRef.current){
          skipNextDebounceRef.current=true;
          setF(function(prev){return Object.assign({},prev,{id:normCreated.id});});
          setSaveState({status:'saved',msg:'Сохранено'});
        }
        var pending=diffTaskToFbUpdates(normCreated.id, confirmedRef.current, fRef.current);
        if(queuedRef.current || pending.hasChanges){
          queuedRef.current=false;
          return flushSave(allowSetState);
        }
      }).catch(function(err){
        savingRef.current=false;
        if(allowSetState && isMountedRef.current){
          setSaveState({status:'error',msg:(err&&err.message)||'Не удалось создать задачу'});
        }
      });
    }

    // 2. Точечное обновление существующей задачи
    var diff=diffTaskToFbUpdates(cur.id, confirmedRef.current, cur);
    if(!diff.hasChanges){
      return Promise.resolve();
    }

    savingRef.current=true;
    queuedRef.current=false;
    if(allowSetState && isMountedRef.current) setSaveState({status:'saving',msg:'Сохранение…'});

    return Promise.resolve(autoRef.current(cur.id, diff)).then(function(){
      savingRef.current=false;
      if(confirmedRef.current){
        confirmedRef.current=applyTaskDiff(confirmedRef.current, diff);
      }
      var stillDirty=diffTaskToFbUpdates(cur.id, confirmedRef.current, fRef.current);
      if(queuedRef.current || stillDirty.hasChanges){
        queuedRef.current=false;
        return flushSave(allowSetState);
      }
      if(allowSetState && isMountedRef.current){
        setSaveState({status:'saved',msg:'Сохранено'});
      }
    }).catch(function(err){
      savingRef.current=false;
      if(err && err.code==='TASK_DELETED'){
        extDeletedRef.current=true;
        if(allowSetState && isMountedRef.current){
          setSaveState({status:'deleted',msg:'Задача удалена другим сотрудником'});
        }
        return;
      }
      if(allowSetState && isMountedRef.current){
        setSaveState({status:'error',msg:(err&&err.message)||'Ошибка сохранения в базу'});
      }
    });
  };

  useEffect(function(){
    if(!mounted.current){mounted.current=true;return;}
    if(skipNextDebounceRef.current){
      skipNextDebounceRef.current=false;
      return;
    }
    if(extDeletedRef.current||maintenance) return;
    if(saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current=setTimeout(function(){ flushSave(true); },500);
    return function(){ if(saveTimer.current) clearTimeout(saveTimer.current); };
  },[f]);

  useEffect(function(){
    isMountedRef.current=true;
    return function(){
      isMountedRef.current=false;
      if(saveTimer.current) clearTimeout(saveTimer.current);
      if(deletedRef.current || extDeletedRef.current || maintenance) return;
      flushSave(false);
    };
  },[]);

  var subDone=(f.sub||[]).filter(function(s){return s.done;}).length;
  var setSub=function(id,patch){
    if(extDeletedRef.current||maintenance) return;
    setF(function(s){
      return Object.assign({},s,{
        sub:(s.sub||[]).map(function(x){return x.id===id?Object.assign({},x,patch):x;})
      });
    });
  };
  var addSub=function(t){
    if(extDeletedRef.current||maintenance) return;
    setF(function(s){
      var list=s.sub||[];
      return Object.assign({},s,{
        sub:list.concat([{id:newSubId(),t:t,done:false,order:list.length,createdAt:Date.now()}])
      });
    });
  };
  var rmSub=function(id){
    if(extDeletedRef.current||maintenance) return;
    setF(function(s){
      return Object.assign({},s,{sub:(s.sub||[]).filter(function(x){return x.id!==id;})});
    });
  };
  var toggleType=function(tid){
    if(extDeletedRef.current||maintenance) return;
    setF(function(s){
      var types=s.types||[];
      return Object.assign({},s,{types:types.includes(tid)?types.filter(function(x){return x!==tid;}):types.concat([tid])});
    });
  };
  var submitType=function(){
    if(extDeletedRef.current||maintenance) return;
    var label=ttInput.trim(); if(!label)return;
    var match=Object.entries(taskTypes).find(function(e){return e[1].label.toLowerCase()===label.toLowerCase();});
    if(match) toggleType(match[0]);
    else if(createType) toggleType(createType(label, ttColor));
    setTtInput('');
  };
  var isAdmin=(members[me]||{}).role==='admin';
  var addCom=function(){
    if(extDeletedRef.current||maintenance) return;
    if(!comText.trim())return;
    setF(function(s){
      return Object.assign({},s,{
        coms:(s.coms||[]).concat([{id:newComId(),who:me,ts:Date.now(),text:comText.trim()}])
      });
    });
    setComText('');
  };
  var delCom=function(id){
    if(extDeletedRef.current||maintenance) return;
    setF(function(s){
      return Object.assign({},s,{coms:(s.coms||[]).filter(function(x){return x.id!==id;})});
    });
  };

  var activeId=f.id||(init&&init.id);
  var liveRunning=live&&live.time&&live.time.run;
  var readOnly=extDeletedRef.current||maintenance;

  var statusText=(function(){
    if(maintenance) return 'Режим обслуживания — редактирование временно заблокировано';
    if(saveState.status==='deleted') return saveState.msg;
    if(saveState.status==='error') return saveState.msg;
    if(saveState.status==='saving') return saveState.msg||'Сохранение…';
    if(saveState.status==='saved') return 'Все изменения сохранены в базе';
    if(saveState.status==='new') return 'Введите название — задача сохранится автоматически';
    return 'Все изменения сохраняются автоматически';
  })();

  var statusCls='msave-status'+(saveState.status==='error'||saveState.status==='deleted'?' err':saveState.status==='saved'?' ok':saveState.status==='saving'?' busy':'');

  return el('div',{className:'overlay',onMouseDown:function(e){if(e.target===e.currentTarget)onClose();}},
    el('div',{className:'modal'},
      el('button',{className:'mclose',onClick:onClose},el(Icon,{d:IC.x,size:16})),
      el('h3',null,activeId?'Редактировать задачу':'Новая задача'),
      el('div',{className:statusCls,style:{margin:'2px 0 10px'}},
        el('span',null,statusText),
        saveState.status==='error'&&el('button',{type:'button',className:'btn xs ghost',
          style:{marginLeft:8},onClick:function(){flushSave(true);}},'Повторить')
      ),
      el('div',{className:'f',style:readOnly?{opacity:.65,pointerEvents:'none'}:undefined},

        el('div',{className:'msec'},
          el('label',null,'Название'),
          el('input',{type:'text',autoFocus:!init,placeholder:'Что нужно сделать?',value:f.title,
            disabled:readOnly,
            onChange:function(e){set('title',e.target.value);}})
        ),

        el('div',{className:'msec'},
          el('label',null,'Описание'),
          el('textarea',{rows:2,placeholder:'Детали, ссылки, критерии готовности…',value:f.desc,
            disabled:readOnly,
            onChange:function(e){set('desc',e.target.value);}})
        ),

        el('div',{className:'mrow c3'},
          el('div',{className:'msec'},
            el('label',null,'Проект'),
            el('select',{value:f.project||'',disabled:readOnly,onChange:function(e){set('project',e.target.value||null);}},
              el('option',{value:''},'— Без проекта —'),
              Object.entries(projects).filter(function(e){return !e[1].archived;}).map(function(e){
                return el('option',{key:e[0],value:e[0]},e[1].name);
              })
            )
          ),
          el('div',{className:'msec'},
            el('label',null,'Доска'),
            el('div',{className:'seg',style:{height:'auto'}},
              Object.entries(BOARDS).map(function(e){
                var k=e[0],b=e[1];
                return el('button',{key:k,type:'button',className:f.board===k?'on':'',
                  onClick:function(){
                    if(readOnly) return;
                    setF(function(s){return Object.assign({},s,{board:k,col:colsOf(k)[0].id});});
                  }},b.title);
              })
            )
          ),
          el('div',{className:'msec'},
            el('label',null,'Исполнитель'),
            el('div',{className:'avasel'},
              Object.entries(members).map(function(e){
                var k=e[0],m=e[1];
                return el('button',{key:k,type:'button',className:f.who===k?'on':'',style:{background:m.c},
                  title:m.name,onClick:function(){set('who',k);}},m.ini);
              })
            )
          )
        ),

        el('div',{className:'msec'},
          el('label',null,'Команда'),
          el('div',{className:'chipsel'},
            Object.entries(channels).map(function(e){
              var k=e[0],c=e[1];
              return el('button',{key:k,type:'button',
                style:f.ch===k?{background:cmix(c.c,15),borderColor:c.c,color:c.c}:{},
                onClick:function(){set('ch',k);}},c.label);
            })
          ),
          el('label',{style:{marginTop:12}},'Типы задач'),
          el('div',{ref:ttRef,style:{position:'relative'}},
            el('button',{type:'button',className:'ttsel-btn',
              onClick:function(){setTtOpen(function(o){return !o;});}},
              (f.types&&f.types.length)
                ? el('span',{style:{display:'flex',flexWrap:'wrap',gap:4,flex:1,minWidth:0}},
                    f.types.map(function(tid){
                      var tp=taskTypes[tid]; if(!tp) return null;
                      return el('span',{key:tid,className:'ttype',style:{background:tp.c}},tp.label);
                    })
                  )
                : el('span',{style:{color:'var(--mut)'}},'Выберите типы…'),
              el('span',{style:{marginLeft:'auto',color:'var(--mut)',flex:'0 0 auto'}},'▾')
            ),
            ttOpen&&el('div',{className:'ttsel-panel'},
              Object.entries(taskTypes).map(function(e){
                var k=e[0],tp=e[1];
                var on=(f.types||[]).includes(k);
                return el('button',{type:'button',key:k,className:'ttsel-item'+(on?' on':''),
                  onClick:function(){toggleType(k);}},
                  el('span',{className:'dot',style:{background:tp.c}}),
                  el('span',{style:{flex:1,textAlign:'left'}},tp.label),
                  on&&el(Icon,{d:IC.check,size:14})
                );
              }),
              el('div',{className:'ttsel-new'},
                el('input',{placeholder:'Новый тип + Enter…',value:ttInput,
                  onChange:function(e){setTtInput(e.target.value);},
                  onKeyDown:function(e){
                    if(e.key==='Enter'){e.preventDefault();submitType();}
                  }}),
                el('div',{className:'swatches',style:{marginTop:6}},
                  ['#E5484D','#FF8A00','#E8930C','#0FA36B','#0EA5C6','#2E6BFF','#8B5CF6','#F0447E'].map(function(c){
                    return el('button',{key:c,type:'button',className:'sw'+(ttColor===c?' on':''),
                      style:{background:c},title:c,onClick:function(){setTtColor(c);}});
                  })
                )
              )
            )
          )
        ),

        el('div',{className:'mrow c3'},
          el('div',{className:'msec'},
            el('label',null,'Дедлайн'),
            el('input',{type:'date',value:f.due,disabled:readOnly,onChange:function(e){if(e.target.value) set('due',e.target.value);}})
          ),
          el('div',{className:'msec'},
            el('label',null,'Повтор'),
            el('select',{value:f.repeat,disabled:readOnly,onChange:function(e){set('repeat',e.target.value);}},
              Object.entries(REPEAT).map(function(e){
                return el('option',{key:e[0],value:e[0]},e[1].l);
              })
            )
          ),
          el('div',{className:'msec'},
            el('label',null,'Статус'),
            el('select',{value:f.col,disabled:readOnly,onChange:function(e){set('col',e.target.value);}},
              colsOf(f.board).map(function(c){
                return el('option',{key:c.id,value:c.id},c.t);
              })
            )
          )
        ),

        el('div',{className:'mrow '+(activeId&&live?'c2':'c1')},
          el('div',{className:'msec'},
            el('label',null,'Приоритет'),
            el('div',{className:'seg',style:{height:'auto'}},
              [['high','▲ Выс.'],['mid','● Сред.'],['low','▽ Низ.']].map(function(e){
                return el('button',{key:e[0],type:'button',className:f.pr===e[0]?'on':'',
                  onClick:function(){set('pr',e[0]);}},e[1]);
              })
            )
          ),
          activeId&&live&&el('div',{className:'msec'},
            el('label',null,'Таймер задачи'),
            el('div',{className:'trow',style:{marginTop:0}},
              el('b',{className:'ttime',style:{fontSize:17,minWidth:80}},fmtDur(elapsed(live,now))),
              el('button',{className:'btn sm '+(liveRunning?'ghost':'pri'),
                onClick:function(){toggleTimer(activeId);}},
                el(Icon,{d:liveRunning?IC.pause:IC.play,size:11,sw:2.4}),liveRunning?'Пауза':'Старт'),
              el('button',{className:'btn sm ghost',onClick:function(){resetTimer(activeId);}},'Сброс')
            )
          )
        ),

        el('div',{className:'msec'},
          el('label',null,'Чек-лист'+((f.sub||[]).length>0?' · '+subDone+'/'+(f.sub||[]).length:'')),
          (f.sub||[]).map(function(s,i){
            return el('div',{key:s.id||i,className:'ck'+(s.done?' done':'')},
              el('input',{type:'checkbox',checked:!!s.done,disabled:readOnly,onChange:function(){setSub(s.id,{done:!s.done});}}),
              el('span',null,s.t),
              el('button',{type:'button',className:'rm',title:'Убрать пункт',
                onClick:function(){rmSub(s.id);}},
                el(Icon,{d:IC.x,size:11}))
            );
          }),
          el('div',{className:'ckadd'},
            el('input',{placeholder:'Новый пункт и Enter…',disabled:readOnly,
              onKeyDown:function(e){
                if(e.key==='Enter'&&e.target.value.trim()){addSub(e.target.value.trim());e.target.value='';}
              }})
          )
        ),

        el('div',{className:'msec'},
          el('label',null,'Комментарии'+((f.coms||[]).length>0?' · '+(f.coms||[]).length:'')),
          el('div',{className:'cmts'},
            (f.coms||[]).length===0&&el('div',{className:'cempty'},'Пока тихо — напишите первым.'),
            (f.coms||[]).map(function(c,i){
              var canDel=isAdmin||c.who===me;
              return el('div',{key:c.id||i,className:'cmt'},
                el(Avatar,{id:c.who,size:24}),
                el('div',{className:'b'},
                  el('div',{className:'cmt-h'},
                    el('small',null,(members[c.who]||{short:'—'}).short+(c.who===me?' · вы':'')+' · '+fmtT(c.ts)),
                    canDel&&el('button',{type:'button',className:'cmt-del',title:'Удалить комментарий',
                      onClick:function(){delCom(c.id);}},
                      el(Icon,{d:IC.trash,size:11}))
                  ),
                  el('p',null,c.text)
                )
              );
            })
          ),
          el('div',{className:'cinput'},
            el('input',{placeholder:'Комментарий…',value:comText,disabled:readOnly,
              onChange:function(e){setComText(e.target.value);},
              onKeyDown:function(e){if(e.key==='Enter')addCom();}}),
            el('button',{type:'button',className:'csend',title:'Отправить',onClick:addCom},el(Icon,{d:IC.up,size:15,sw:2}))
          )
        ),

        el('div',{className:'msec'},
          el(PhotoBlock,{
            attachments:f.attachments||[],
            onChange:function(next){
              var normalized=(next||[]).map(function(a){
                return a.id?a:Object.assign({},a,{id:newAttId()});
              });
              set('attachments',normalized);
            }
          })
        )
      ),
      el('div',{className:'mfoot'},
        activeId&&!extDeletedRef.current&&!maintenance&&el('button',{className:'btn danger',
          onClick:function(){deletedRef.current=true;onDelete(activeId);}},
          el(Icon,{d:IC.trash,size:14}),'Удалить'),
        el('span',{style:{flex:1}}),
        saveState.status==='error'&&el('button',{type:'button',className:'btn sm pri',
          onClick:function(){flushSave(true);}},'Повторить сохранение'),
        el('button',{className:'btn ghost',onClick:onClose},'Закрыть')
      )
    )
  );
}

console.log('✓ 07-modals.js загружен');
