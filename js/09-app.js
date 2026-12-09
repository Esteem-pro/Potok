// js/09-app.js
// Главный компонент приложения + безопасная v2-синхронизация Firebase RTDB

var el = React.createElement;
function App(props){
  var authUser=props.authUser||null;
  var onSignOut=props.onSignOut||function(){};
  var saved = useRef(loadState()).current || {};
  var fbEnabled=!!(window.firebase&&window.FIREBASE_CONFIG&&window.FIREBASE_CONFIG.databaseURL);

  var r1=useState('mine'),view=r1[0],setView=r1[1];
  var rSide=useState(function(){return window.innerWidth>1040;}),sideOpen=rSide[0],setSideOpen=rSide[1];
  var goView=function(v){setView(v);if(window.innerWidth<=1040)setSideOpen(false);};
  var r2=useState(saved.ui&&saved.ui.mode||'board'),mode=r2[0],setMode=r2[1];
  var r3=useState(saved.ui&&saved.ui.group||'status'),group=r3[0],setGroup=r3[1];
  var r4=useState(saved.ui&&saved.ui.sort||'due-asc'),sort=r4[0],setSort=r4[1];
  var r5=useState(saved.theme==='dark'?'dark':'light'),theme=r5[0],setTheme=r5[1];

  // В Firebase-режиме не подмешиваем случайный localStorage/SEED в состояние базы
  var r6=useState(function(){
    if(fbEnabled) return [];
    return (saved.tasks||SEED).map(function(t){return normTask(t,false);}).filter(Boolean);
  }),tasks=r6[0],setTasks=r6[1];
  var r7=useState(function(){
    if(fbEnabled) return [];
    return Array.isArray(saved.log)?saved.log:SEED_LOG;
  }),log=r7[0],setLog=r7[1];
  var r8=useState(function(){
    if(fbEnabled) return DEFAULT_CHANNELS;
    return saved.channels&&Object.keys(saved.channels).length?saved.channels:DEFAULT_CHANNELS;
  }),channels=r8[0],setChannels=r8[1];
  var r9=useState(function(){
    var src=(!fbEnabled&&saved.members&&Object.keys(saved.members).length)?saved.members:DEFAULT_MEMBERS;
    return Object.fromEntries(Object.entries(src).map(function(e){
      return [e[0],Object.assign({role:e[0]==='ak'?'admin':'member'},e[1])];
    }));
  }),members=r9[0],setMembers=r9[1];
  var r10=useState(function(){
    var src=(!fbEnabled&&saved.members&&Object.keys(saved.members).length)?saved.members:DEFAULT_MEMBERS;
    return saved.me&&src[saved.me]?saved.me:Object.keys(src)[0];
  }),me=r10[0],setMe=r10[1];
  var r12=useState(function(){
    if(fbEnabled) return DEFAULT_PROJECTS;
    return saved.projects&&Object.keys(saved.projects).length?saved.projects:DEFAULT_PROJECTS;
  }),projects=r12[0],setProjects=r12[1];
  var r13=useState(function(){
    if(fbEnabled) return DEFAULT_TASK_TYPES;
    return saved.taskTypes&&Object.keys(saved.taskTypes).length?saved.taskTypes:DEFAULT_TASK_TYPES;
  }),taskTypes=r13[0],setTaskTypes=r13[1];
  var r15=useState(saved.cardFields||DEFAULT_CARD_FIELDS),cardFields=r15[0],setCardFields=r15[1];
  var r16=useState(saved.scratch||''),scratch=r16[0],setScratch=r16[1];
  var r17=useState(''),q=r17[0],setQ=r17[1];
  var r18=useState([]),chF=r18[0],setChF=r18[1];
  var r19=useState([]),whoF=r19[0],setWhoF=r19[1];
  var r21=useState([]),prjF=r21[0],setPrjF=r21[1];
  var r23=useState('all'),prF=r23[0],setPrF=r23[1];
  var r24=useState('all'),dueF=r24[0],setDueF=r24[1];
  var r25=useState(null),modal=r25[0],setModal=r25[1];
  var r26=useState([]),toasts=r26[0],setToasts=r26[1];
  var r27=useState(false),notifOpen=r27[0],setNotifOpen=r27[1];
  var r28=useState(Date.now()),now=r28[0],setNow=r28[1];
  var r29=useState(false),showCardSettings=r29[0],setShowCardSettings=r29[1];
  var r30=useState(null),quickDD=r30[0],setQuickDD=r30[1];
  var r31=useState([]),selectedIds=r31[0],setSelectedIds=r31[1];
  var r32=useState(false),cmdOpen=r32[0],setCmdOpen=r32[1];
  var kRef=useRef(0);
  var searchRef=useRef(null);

  // Состояние подключения, синхронизации и режима обслуживания
  var fbRef=useRef(null);
  var fbReady=useRef(!fbEnabled);
  var fbOnlineRef=useRef(typeof navigator==='undefined'?true:navigator.onLine!==false);
  var hadConnRef=useRef(false);
  var rFb=useState(!fbEnabled), fbSynced=rFb[0], setFbSynced=rFb[1];
  var rFbErr=useState(null), fbInitErr=rFbErr[0], setFbInitErr=rFbErr[1];
  var rFbRetry=useState(0), fbRetryTick=rFbRetry[0], setFbRetryTick=rFbRetry[1];
  var rOnline=useState(typeof navigator==='undefined'?true:navigator.onLine!==false), fbOnline=rOnline[0], setFbOnline=rOnline[1];
  var rPend=useState(0), pendingWrites=rPend[0], setPendingWrites=rPend[1];
  var rMaint=useState(null), maintenance=rMaint[0], setMaintenance=rMaint[1];

  var tasksRef=useRef(tasks); tasksRef.current=tasks;
  var channelsRef=useRef(channels); channelsRef.current=channels;
  var membersRef=useRef(members); membersRef.current=members;
  var projectsRef=useRef(projects); projectsRef.current=projects;
  var taskTypesRef=useRef(taskTypes); taskTypesRef.current=taskTypes;
  var meRef=useRef(me); meRef.current=me;
  var maintRef=useRef(maintenance); maintRef.current=maintenance;

  useEffect(function(){
    document.documentElement.classList.toggle('dark',theme==='dark');
  },[theme]);

  // В Firebase-режиме храним в localStorage только локальные настройки интерфейса
  useEffect(function(){
    var tid=setTimeout(function(){
      try{
        var payload=fbEnabled
          ? {me:me,cardFields:cardFields,scratch:scratch,theme:theme,ui:{mode:mode,group:group,sort:sort}}
          : {tasks:tasks,log:log,channels:channels,members:members,me:me,
             projects:projects,taskTypes:taskTypes,cardFields:cardFields,
             scratch:scratch,theme:theme,ui:{mode:mode,group:group,sort:sort}};
        localStorage.setItem(LS_KEY,JSON.stringify(payload));
      }catch(e){}
    },400);
    return function(){clearTimeout(tid);};
  },[fbEnabled,tasks,log,channels,members,me,projects,taskTypes,cardFields,scratch,theme,mode,group,sort]);

  var toast=function(msg,action,type){
    var id=Date.now()+Math.random();
    setToasts(function(t){return t.concat([{id:id,msg:msg,action:action,type:type}]);});
    setTimeout(function(){
      setToasts(function(t){return t.filter(function(x){return x.id!==id;});});
    },3800);
  };
  var killToast=function(id){
    setToasts(function(t){return t.filter(function(x){return x.id!==id;});});
  };
  var toastRef=useRef(toast); toastRef.current=toast;

  var isCurrentAdmin=function(){
    return ((membersRef.current[meRef.current]||{}).role==='admin');
  };
  var isMaintenanceLocked=function(){
    return !!(fbEnabled&&maintRef.current&&maintRef.current.active&&!isCurrentAdmin());
  };

  /* ===== ХЕЛПЕРЫ ЗАПИСИ В FIREBASE RTDB (Promise + ошибки + проверка) ===== */
  var buildLegacyMigrationPayload=function(legacyVal){
    var nowTs=Date.now();
    if(!legacyVal||typeof legacyVal!=='object'){
      return {
        meta:{
          schemaVersion:SCHEMA_VERSION,
          initializedAt:nowTs,
          maintenance:{active:false}
        },
        channels:fbClean(DEFAULT_CHANNELS),
        members:fbClean(DEFAULT_MEMBERS),
        projects:fbClean(DEFAULT_PROJECTS),
        taskTypes:fbClean(DEFAULT_TASK_TYPES)
      };
    }
    var tasksMap={};
    var rawTasks=legacyVal.tasks?(Array.isArray(legacyVal.tasks)?legacyVal.tasks:Object.values(legacyVal.tasks)):[];
    rawTasks.filter(Boolean).forEach(function(t){
      var nt=normTask(t,true);
      if(nt&&nt.id!=null) tasksMap[fbTaskKey(nt.id)]=taskToFirebase(nt);
    });
    var logMap={};
    var rawLog=legacyVal.log?(Array.isArray(legacyVal.log)?legacyVal.log:Object.values(legacyVal.log)):[];
    rawLog.filter(Boolean)
      .sort(function(a,b){return (b.ts||0)-(a.ts||0);})
      .slice(0,100)
      .forEach(function(e){
        var eid=fbSafeKey(e.id||newLogId());
        logMap[eid]=fbClean(Object.assign({},e,{id:eid}));
      });
    var res={
      meta:{
        schemaVersion:SCHEMA_VERSION,
        initializedAt:nowTs,
        migratedFromLegacyAt:nowTs,
        maintenance:{active:false}
      },
      channels:fbClean(legacyVal.channels&&Object.keys(legacyVal.channels).length?legacyVal.channels:DEFAULT_CHANNELS),
      members:fbClean(legacyVal.members&&Object.keys(legacyVal.members).length?legacyVal.members:DEFAULT_MEMBERS),
      projects:fbClean(legacyVal.projects||DEFAULT_PROJECTS),
      taskTypes:fbClean(legacyVal.taskTypes||DEFAULT_TASK_TYPES)
    };
    if(Object.keys(tasksMap).length) res.tasks=tasksMap;
    if(Object.keys(logMap).length) res.log=logMap;
    return res;
  };

  var fbUpdate=function(updates, opts){
    opts=opts||{};
    var keys=updates?Object.keys(updates):[];
    if(!keys.length) return Promise.resolve();
    if(!fbEnabled) return Promise.resolve();
    if(!fbRef.current||!fbReady.current){
      var notReadyErr=new Error('База данных ещё не синхронизирована');
      notReadyErr.code='FB_NOT_READY';
      return Promise.reject(notReadyErr);
    }
    if(!opts.allowInMaintenance && maintRef.current && maintRef.current.active){
      var mErr=new Error('Идёт обслуживание базы — изменения временно заблокированы');
      mErr.code='MAINTENANCE_MODE';
      return Promise.reject(mErr);
    }
    var clean={};
    keys.forEach(function(k){ clean[k]=fbClean(updates[k]); });
    if(!fbOnlineRef.current || (typeof navigator!=='undefined'&&navigator.onLine===false)){
      toastRef.current('Нет интернета — изменения поставлены в очередь на отправку',null,'warn');
    }
    setPendingWrites(function(c){return c+1;});
    return fbRef.current.update(clean).then(function(){
      setPendingWrites(function(c){return Math.max(0,c-1);});
    },function(err){
      setPendingWrites(function(c){return Math.max(0,c-1);});
      console.error('FB update failed:',err);
      throw err;
    });
  };

  // Атомарный коммит данных + записи в историю одним запросом update()
  var fbCommit=function(updates, logSpec, opts){
    var u=Object.assign({},updates||{});
    var ev=null;
    if(logSpec&&logSpec.text){
      ev={id:newLogId(),ts:Date.now(),type:logSpec.type||'edit',text:logSpec.text};
      u['log/'+ev.id]=ev;
    }
    if(!fbEnabled){
      if(ev) setLog(function(l){return [ev].concat(l).slice(0,160);});
      return Promise.resolve(ev);
    }
    return fbUpdate(u,opts).then(function(){
      if(ev){
        setLog(function(l){
          if(l.some(function(x){return x.id===ev.id;})) return l;
          return [ev].concat(l).slice(0,160);
        });
      }
      return ev;
    });
  };

  // Проверка существования задачи в базе перед патчем (защита от частичного воскрешения)
  var ensureTaskExistsInFb=function(id){
    if(!fbEnabled){
      if(!tasksRef.current.some(function(x){return x.id===id;})){
        var le=new Error('Задача удалена'); le.code='TASK_DELETED';
        return Promise.reject(le);
      }
      return Promise.resolve(true);
    }
    if(!fbRef.current||!fbReady.current){
      var nr=new Error('База данных ещё не синхронизирована'); nr.code='FB_NOT_READY';
      return Promise.reject(nr);
    }
    if(!fbOnlineRef.current){
      if(!tasksRef.current.some(function(x){return x.id===id;})){
        var oe=new Error('Задача удалена'); oe.code='TASK_DELETED';
        return Promise.reject(oe);
      }
      return Promise.resolve(true);
    }
    return fbRef.current.child('tasks/'+fbTaskKey(id)+'/id').once('value').then(function(snap){
      if(!snap.exists()){
        var de=new Error('Задача была удалена другим сотрудником');
        de.code='TASK_DELETED';
        throw de;
      }
      return true;
    });
  };

  var fbPatchExistingTask=function(id, fieldPatch, logSpec){
    return ensureTaskExistsInFb(id).then(function(){
      var u={}, base='tasks/'+fbTaskKey(id)+'/';
      Object.keys(fieldPatch).forEach(function(k){
        u[base+k]=fbClean(fieldPatch[k]);
      });
      u[base+'updatedAt']=Date.now();
      return fbCommit(u,logSpec);
    });
  };

  var fbFetchFreshTasks=function(){
    if(!fbEnabled||!fbRef.current||!fbReady.current) return Promise.resolve(tasksRef.current);
    return fbRef.current.child('tasks').once('value').then(function(snap){
      var val=snap.val();
      if(!val) return [];
      return Object.values(val).filter(Boolean).map(function(t){return normTask(t,true);}).filter(Boolean);
    });
  };

  var toggleMaintenance=function(active){
    if(!fbEnabled||!fbRef.current||!fbReady.current) return Promise.resolve();
    if(!isCurrentAdmin()){
      return Promise.reject(new Error('Только администратор может управлять режимом обслуживания'));
    }
    var next={
      active:!!active,
      by:meRef.current,
      byName:(membersRef.current[meRef.current]||{}).name||'Администратор',
      at:Date.now()
    };
    return fbCommit({'meta/maintenance':next},{
      type:'admin',
      text:'Админ: режим обслуживания '+(active?'включён':'выключен')
    },{allowInMaintenance:true}).then(function(){
      setMaintenance(next);
    });
  };

  var fbImportBackup=function(data){
    if(!fbEnabled) return Promise.resolve();
    if(!isCurrentAdmin()) return Promise.reject(new Error('Недостаточно прав для импорта'));
    if(!(maintRef.current&&maintRef.current.active)){
      return Promise.reject(new Error('Импорт резервной копии разрешён только в режиме обслуживания'));
    }
    var tasksMap={};
    (data.tasks||[]).forEach(function(t){
      var nt=normTask(t,false);
      if(nt&&nt.id!=null) tasksMap[fbTaskKey(nt.id)]=taskToFirebase(nt);
    });
    var u={
      tasks:Object.keys(tasksMap).length?tasksMap:null,
      channels:fbClean(data.channels),
      members:fbClean(data.members),
      projects:fbClean(data.projects||{}),
      taskTypes:fbClean(data.taskTypes||{}),
      'meta/schemaVersion':SCHEMA_VERSION,
      'meta/lastImportAt':Date.now()
    };
    return fbCommit(u,{type:'admin',text:'Админ: импортирован JSON-бэкап ('+Object.keys(tasksMap).length+' задач)'},{allowInMaintenance:true});
  };

  var fbClearAllTasks=function(){
    if(!fbEnabled) return Promise.resolve();
    if(!isCurrentAdmin()) return Promise.reject(new Error('Недостаточно прав'));
    if(!(maintRef.current&&maintRef.current.active)){
      return Promise.reject(new Error('Очистка базы разрешена только в режиме обслуживания'));
    }
    return fbCommit({tasks:null},{type:'admin',text:'Админ: очищены все задачи'},{allowInMaintenance:true});
  };

  /* ===== ИНИЦИАЛИЗАЦИЯ, АТОМАРНАЯ МИГРАЦИЯ И ПОДПИСКИ FIREBASE RTDB ===== */
  useEffect(function(){
    if(!fbEnabled) return;
    var cancelled=false, cleanups=[];
    fbReady.current=false;
    setFbSynced(false);
    setFbInitErr(null);

    try{
      if(!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
      var db=firebase.database();
      var root=db.ref(FB_ROOT_V2);
      var legacyRoot=db.ref(FB_ROOT_LEGACY);
      fbRef.current=root;

      // Мониторинг подключения к Firebase
      var connRef=db.ref('.info/connected');
      var onConn=function(snap){
        var online=!!snap.val();
        fbOnlineRef.current=online;
        if(online){
          if(hadConnRef.current) toastRef.current('Подключение к Firebase восстановлено');
          hadConnRef.current=true;
          setFbOnline(true);
        } else {
          if(hadConnRef.current){
            setFbOnline(false);
            toastRef.current('Потеряна связь с Firebase — изменения отправятся после восстановления сети',null,'warn');
          }
        }
      };
      connRef.on('value',onConn);
      cleanups.push(function(){ connRef.off('value',onConn); });

      var onWinOff=function(){ fbOnlineRef.current=false; setFbOnline(false); };
      var onWinOn=function(){ /* ждём .info/connected */ };
      window.addEventListener('offline',onWinOff);
      window.addEventListener('online',onWinOn);
      cleanups.push(function(){
        window.removeEventListener('offline',onWinOff);
        window.removeEventListener('online',onWinOn);
      });

      // Шаг 1: проверка схемы и атомарная идемпотентная миграция/инициализация через transaction()
      var ensureSchema=function(){
        return root.child('meta/schemaVersion').once('value').then(function(verSnap){
          var ver=verSnap.val();
          if(typeof ver==='number'&&ver>=SCHEMA_VERSION){
            return {migrated:false};
          }
          return legacyRoot.once('value').catch(function(){ return {val:function(){return null;}}; })
            .then(function(legSnap){
              var legVal=legSnap&&legSnap.val?legSnap.val():null;
              var prepared=buildLegacyMigrationPayload(legVal);
              return new Promise(function(resolve,reject){
                root.transaction(function(cur){
                  if(cur&&cur.meta&&typeof cur.meta.schemaVersion==='number'&&cur.meta.schemaVersion>=SCHEMA_VERSION){
                    return; // уже мигрировано другим клиентом — прерываем без перезаписи
                  }
                  return prepared;
                },function(err,committed,finalSnap){
                  if(err){ reject(err); return; }
                  var fv=finalSnap&&finalSnap.val();
                  if(!fv||!fv.meta||fv.meta.schemaVersion<SCHEMA_VERSION){
                    reject(new Error('Не удалось завершить инициализацию схемы v'+SCHEMA_VERSION));
                    return;
                  }
                  resolve({migrated:committed});
                },false);
              });
            });
        });
      };

      // Шаг 2: после успешного завершения транзакции подключаем согласованные подписки
      ensureSchema().then(function(){
        if(cancelled) return;

        var maintRefNode=root.child('meta/maintenance');
        var onMaint=function(s){ setMaintenance(s.val()||{active:false}); };
        maintRefNode.on('value',onMaint);
        cleanups.push(function(){ maintRefNode.off('value',onMaint); });

        var chRef=root.child('channels');
        var onCh=function(s){ setChannels(s.val()||{}); };
        chRef.on('value',onCh);
        cleanups.push(function(){ chRef.off('value',onCh); });

        var mRef=root.child('members');
        var onM=function(s){ setMembers(s.val()||{}); };
        mRef.on('value',onM);
        cleanups.push(function(){ mRef.off('value',onM); });

        var pRef=root.child('projects');
        var onP=function(s){ setProjects(s.val()||{}); };
        pRef.on('value',onP);
        cleanups.push(function(){ pRef.off('value',onP); });

        var ttRef=root.child('taskTypes');
        var onTT=function(s){ setTaskTypes(s.val()||{}); };
        ttRef.on('value',onTT);
        cleanups.push(function(){ ttRef.off('value',onTT); });

        var lRef=root.child('log').limitToLast(100);
        var onL=function(s){
          var val=s.val();
          if(!val){ setLog([]); return; }
          var arr=Object.values(val).filter(Boolean).sort(function(a,b){return (b.ts||0)-(a.ts||0);});
          setLog(arr);
        };
        lRef.on('value',onL);
        cleanups.push(function(){ lRef.off('value',onL); });

        // Подписки на задачи: upsert в child_added и child_changed исключает гонку с начальной загрузкой
        var tRef=root.child('tasks');
        var upsertTask=function(s){
          var val=s.val();
          if(!val||val.id==null) return;
          var nt=normTask(val,true);
          if(!nt) return;
          setTasks(function(prev){
            var found=false;
            var next=prev.map(function(x){
              if(x.id===nt.id){ found=true; return nt; }
              return x;
            });
            return found?next:[nt].concat(prev);
          });
        };
        var onRem=function(s){
          var val=s.val();
          var rid=(val&&val.id!=null)?val.id:Number(String(s.key).replace(/^t_/,''));
          setTasks(function(prev){ return prev.filter(function(x){ return x.id!==rid; }); });
        };

        tRef.on('child_added',upsertTask);
        tRef.on('child_changed',upsertTask);
        tRef.on('child_removed',onRem);
        cleanups.push(function(){
          tRef.off('child_added',upsertTask);
          tRef.off('child_changed',upsertTask);
          tRef.off('child_removed',onRem);
        });

        // Дожидаемся первичного снимка задач и справочников перед открытием записи
        return Promise.all([
          tRef.once('value'),
          chRef.once('value'),
          mRef.once('value'),
          pRef.once('value'),
          ttRef.once('value'),
          maintRefNode.once('value')
        ]).then(function(snaps){
          if(cancelled) return;
          var tv=snaps[0].val();
          if(!tv){
            setTasks([]);
          } else {
            var arr=Object.values(tv).filter(Boolean).map(function(t){return normTask(t,true);}).filter(Boolean);
            setTasks(arr);
          }
          setChannels(snaps[1].val()||{});
          setMembers(snaps[2].val()||{});
          setProjects(snaps[3].val()||{});
          setTaskTypes(snaps[4].val()||{});
          setMaintenance(snaps[5].val()||{active:false});
          fbReady.current=true;
          setFbSynced(true);
          console.log('✓ Firebase RTDB v'+SCHEMA_VERSION+' готов (точечная синхронизация)');
        });
      }).catch(function(err){
        if(cancelled) return;
        console.error('Firebase init/migration failed:',err);
        fbReady.current=false;
        setFbSynced(false);
        setFbInitErr((err&&err.message)||'Не удалось подключиться к Firebase');
        toastRef.current('Ошибка подключения к базе: '+((err&&err.message)||'проверьте сеть и права'),null,'warn');
      });

      return function(){
        cancelled=true;
        cleanups.forEach(function(fn){ try{fn();}catch(e){} });
      };
    }catch(e){
      console.error('Firebase init exception:',e);
      fbReady.current=false;
      setFbSynced(false);
      setFbInitErr((e&&e.message)||'Ошибка инициализации Firebase');
    }
  },[fbEnabled,fbRetryTick]);

  /* тик таймеров */
  var anyRunning=useMemo(function(){
    return tasks.some(function(t){return t.time&&t.time.run;});
  },[tasks]);
  useEffect(function(){
    if(!anyRunning) return;
    setNow(Date.now());
    var iv=setInterval(function(){setNow(Date.now());},1000);
    return function(){clearInterval(iv);};
  },[anyRunning]);

  // Личный таймер: останавливает только предыдущий запущенный таймер текущего пользователя
  var toggleTimer=function(id){
    var t=tasksRef.current.find(function(x){return x.id===id;});
    if(!t) return Promise.resolve();
    var wasRunning=!!(t.time&&t.time.run);
    var nowTs=Date.now(), u={}, changed={};
    tasksRef.current.forEach(function(x){
      if(x.id===id){
        var cur=x.time||{s:0,run:null,who:null};
        var nt=cur.run
          ? {s:cur.s+Math.max(0,Math.round((nowTs-cur.run)/1000)),run:null,who:null}
          : {s:cur.s||0,run:nowTs,who:meRef.current};
        changed[x.id]=nt;
        u['tasks/'+fbTaskKey(x.id)+'/time']=nt;
        u['tasks/'+fbTaskKey(x.id)+'/updatedAt']=nowTs;
      } else if(x.time&&x.time.run&&(!x.time.who||x.time.who===meRef.current)){
        var stopped={s:(x.time.s||0)+Math.max(0,Math.round((nowTs-x.time.run)/1000)),run:null,who:null};
        changed[x.id]=stopped;
        u['tasks/'+fbTaskKey(x.id)+'/time']=stopped;
        u['tasks/'+fbTaskKey(x.id)+'/updatedAt']=nowTs;
      }
    });
    return ensureTaskExistsInFb(id).then(function(){
      return fbCommit(u);
    }).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return changed[x.id]?Object.assign({},x,{time:changed[x.id]}):x;});
      });
      if(!wasRunning) toast('Таймер запущен: «'+(t.title.length>30?t.title.slice(0,30)+'…':t.title)+'»');
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось переключить таймер',null,'warn');
    });
  };

  var resetTimer=function(id){
    var nt={s:0,run:null,who:null};
    return fbPatchExistingTask(id,{time:nt}).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return x.id===id?Object.assign({},x,{time:nt}):x;});
      });
      toast('Таймер сброшен');
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось сбросить таймер',null,'warn');
    });
  };

  /* привязка Google-аккаунта к сотруднику (идемпотентно) */
  var regInFlightRef=useRef(false);
  useEffect(function(){
    if(!authUser||!fbSynced||regInFlightRef.current) return;
    var email=(authUser.email||'').toLowerCase();
    var entry=Object.entries(members).find(function(e){
      return e[1].uid===authUser.uid || (e[1].email&&e[1].email.toLowerCase()===email);
    });
    if(entry){
      if(me!==entry[0]) setMe(entry[0]);
      return;
    }
    var hasAdmin=Object.values(members).some(function(m){return m.role==='admin';});
    var isAdmin=!hasAdmin||(window.ADMIN_EMAILS||[]).some(function(a){return a.toLowerCase()===email;});
    var key='u'+authUser.uid.replace(/[^a-zA-Z0-9]/g,'').slice(0,8);
    var parts=(authUser.displayName||authUser.email||'?').split(/\s+/);
    var ini=parts.map(function(w){return w[0];}).slice(0,2).join('').toUpperCase()||'?';
    var short=parts.length>1?parts[0]+' '+parts[1][0]+'.':(parts[0]||'?');
    var palette=(typeof MEMBER_PALETTE!=='undefined'&&MEMBER_PALETTE)||['#FF5A2D','#2E6BFF','#0FA36B','#8B5CF6','#F0447E','#0EA5C6','#E8930C'];
    var newMem={name:authUser.displayName||email,short:short,ini:ini,
      c:palette[Object.keys(members).length%palette.length],
      role:isAdmin?'admin':'member',uid:authUser.uid,email:authUser.email,
      photo:authUser.photoURL||null};
    regInFlightRef.current=true;
    var u={}; u['members/'+key]=fbClean(newMem);
    fbCommit(u,{type:'admin',text:'Вход: '+email+(isAdmin?' (админ)':'')},{allowInMaintenance:true}).then(function(){
      setMembers(function(m){
        if(m[key]) return m;
        var o=Object.assign({},m);
        o[key]=newMem;
        return o;
      });
      setMe(key);
    }).catch(function(err){
      console.warn('Member registration failed:',err);
    }).finally(function(){
      regInFlightRef.current=false;
    });
  },[authUser,members,fbSynced]);

  useEffect(function(){ setSelectedIds([]); },[view]);

  var warned=useRef(false);
  useEffect(function(){
    if(warned.current||!fbSynced) return;
    warned.current=true;
    var n=tasks.filter(function(t){return !isDone(t)&&daysLeft(t.due)<0;}).length;
    if(n>0) setTimeout(function(){toast('Просроченных задач: '+n+' — загляните в колокольчик');},800);
  },[fbSynced]);

  /* горячие клавиши */
  useEffect(function(){
    var h=function(e){
      if(e.key==='Escape'){if(window.__potokLightboxOpen)return;setNotifOpen(false);setCmdOpen(false);setQuickDD(null);if(window.innerWidth<=1040)setSideOpen(false);return;}
      var tag=(e.target.tagName||'').toLowerCase();
      var inInput=tag==='input'||tag==='textarea'||tag==='select';
      if(e.metaKey||e.ctrlKey){
        if(e.key==='k'||e.key==='K'||e.key==='л'||e.key==='Л'){e.preventDefault();setCmdOpen(true);return;}
        return;
      }
      if(e.altKey) return;
      if(modal) return;
      if(inInput) return;
      if(e.key==='/'){e.preventDefault();setView(function(v){return (v==='mine'||v==='board'||v==='photo'||v==='video')?v:'mine';});setTimeout(function(){searchRef.current&&searchRef.current.focus();},30);}
      else if(e.key==='n'||e.key==='т') openModal({mode:'new',board:'main'});
      else if(e.key==='t'||e.key==='е') setTheme(function(t){return t==='dark'?'light':'dark';});
      else{
        var v={'1':'mine','2':'photo','3':'video','4':'board','5':'cal','6':'stats','7':'files','8':'feed','9':'admin','0':'fav'}[e.key];
        if(v) goView(v);
      }
    };
    window.addEventListener('keydown',h);
    return function(){window.removeEventListener('keydown',h);};
  },[modal]);

  var toggle=function(val,cur,set){
    set(cur.includes(val)?cur.filter(function(x){return x!==val;}):cur.concat([val]));
  };
  var resetF=function(){setQ('');setChF([]);setWhoF([]);setPrjF([]);setPrF('all');setDueF('all');};
  var hasF=!!(q.trim()||chF.length||whoF.length||prjF.length||prF!=='all'||dueF!=='all');
  var openModal=function(m){
    kRef.current++;
    setModal(Object.assign({},m,{k:kRef.current}));
  };

  /* ===== ИДЕМПОТЕНТНОЕ СОЗДАНИЕ ПОВТОРЯЮЩЕЙСЯ ЗАДАЧИ ===== */
  var spawnRepeat=function(t){
    if(!t||t.repeat==='none') return Promise.resolve(null);
    var dueKey=fbSafeKey(t.due);
    var nd=nextDue(t.due,t.repeat);
    var buildNextTask=function(newId){
      return normTask({
        id:newId,
        board:t.board||'main',
        col:colsOf(t.board||'main')[0].id,
        prevCol:null,
        title:t.title,
        desc:t.desc||'',
        ch:t.ch,
        who:t.who,
        pr:t.pr,
        due:nd,
        sub:(t.sub||[]).map(function(s,i){
          return {id:newSubId(),t:s.t,done:false,order:i,createdAt:Date.now()};
        }),
        coms:[],
        types:(t.types||[]).slice(),
        attachments:[],
        repeat:t.repeat,
        time:null,
        project:t.project||null,
        pinned:false,
        fav:false,
        createdAt:Date.now(),
        updatedAt:Date.now()
      },true);
    };

    if(!fbEnabled){
      if(t.repeatSpawned&&t.repeatSpawned[dueKey]) return Promise.resolve(null);
      var localNext=buildNextTask(nextTaskId());
      setTasks(function(ts){
        return [localNext].concat(ts.map(function(x){
          if(x.id!==t.id) return x;
          var rs=Object.assign({},x.repeatSpawned||{});
          rs[dueKey]={nextId:localNext.id,nextDue:nd,at:Date.now(),by:meRef.current};
          return Object.assign({},x,{repeatSpawned:rs});
        }));
      });
      fbCommit({},{type:'repeat',text:'Повтор: «'+t.title+'» → '+fmt(pdate(nd))});
      toast('Повторяющаяся задача: следующий срок '+fmt(pdate(nd)));
      return Promise.resolve(localNext);
    }

    if(!fbRef.current||!fbReady.current) return Promise.resolve(null);
    var candidateId=nextTaskId();
    var markerRef=fbRef.current.child('tasks/'+fbTaskKey(t.id)+'/repeatSpawned/'+dueKey);
    return new Promise(function(resolve,reject){
      markerRef.transaction(function(cur){
        if(cur) return; // другой клиент уже создал повтор для этого дедлайна
        return {nextId:candidateId,nextDue:nd,at:Date.now(),by:meRef.current};
      },function(err,committed){
        if(err){ reject(err); return; }
        if(!committed){ resolve(null); return; }
        var nt=buildNextTask(candidateId);
        var u={};
        u['tasks/'+fbTaskKey(nt.id)]=taskToFirebase(nt);
        fbCommit(u,{type:'repeat',text:'Повтор: «'+t.title+'» → '+fmt(pdate(nd))}).then(function(){
          setTasks(function(ts){
            if(ts.some(function(x){return x.id===nt.id;})) return ts;
            return [nt].concat(ts);
          });
          toast('Повторяющаяся задача: следующий срок '+fmt(pdate(nd)));
          resolve(nt);
        }).catch(function(e){
          // Откатываем маркер, если создание самого экземпляра не прошло
          markerRef.remove().catch(function(){});
          toast((e&&e.message)||'Не удалось создать повтор задачи',null,'warn');
          reject(e);
        });
      },false);
    }).catch(function(err){
      console.warn('spawnRepeat failed:',err);
      return null;
    });
  };

  /* ===== АТОМАРНЫЕ ОПЕРАЦИИ НАД КОЛЛЕКЦИЯМИ ЗАДАЧИ ПО УНИКАЛЬНЫМ ID ===== */
  var taskOps=useMemo(function(){
    return {
      addSub:function(taskId, text){
        var cur=tasksRef.current.find(function(x){return x.id===taskId;});
        if(!cur) return Promise.resolve();
        var subItem={id:newSubId(),t:text,done:false,order:(cur.sub||[]).length,createdAt:Date.now()};
        return ensureTaskExistsInFb(taskId).then(function(){
          var u={};
          u['tasks/'+fbTaskKey(taskId)+'/subtasks/'+subItem.id]=subItem;
          u['tasks/'+fbTaskKey(taskId)+'/updatedAt']=Date.now();
          return fbCommit(u);
        }).then(function(){
          setTasks(function(ts){
            return ts.map(function(x){
              if(x.id!==taskId) return x;
              if((x.sub||[]).some(function(s){return s.id===subItem.id;})) return x;
              return Object.assign({},x,{sub:(x.sub||[]).concat([subItem])});
            });
          });
        }).catch(function(err){
          toast((err&&err.message)||'Не удалось добавить пункт чек-листа',null,'warn');
        });
      },
      toggleSub:function(taskId, subId){
        var cur=tasksRef.current.find(function(x){return x.id===taskId;});
        var item=cur&&(cur.sub||[]).find(function(s){return s.id===subId;});
        if(!item) return Promise.resolve();
        var nextDone=!item.done;
        return ensureTaskExistsInFb(taskId).then(function(){
          var u={};
          u['tasks/'+fbTaskKey(taskId)+'/subtasks/'+fbSafeKey(subId)+'/done']=nextDone;
          u['tasks/'+fbTaskKey(taskId)+'/updatedAt']=Date.now();
          return fbCommit(u);
        }).then(function(){
          setTasks(function(ts){
            return ts.map(function(x){
              if(x.id!==taskId) return x;
              return Object.assign({},x,{
                sub:(x.sub||[]).map(function(s){return s.id===subId?Object.assign({},s,{done:nextDone}):s;})
              });
            });
          });
        }).catch(function(err){
          toast((err&&err.message)||'Не удалось обновить пункт чек-листа',null,'warn');
        });
      },
      removeSub:function(taskId, subId){
        return ensureTaskExistsInFb(taskId).then(function(){
          var u={};
          u['tasks/'+fbTaskKey(taskId)+'/subtasks/'+fbSafeKey(subId)]=null;
          u['tasks/'+fbTaskKey(taskId)+'/updatedAt']=Date.now();
          return fbCommit(u);
        }).then(function(){
          setTasks(function(ts){
            return ts.map(function(x){
              if(x.id!==taskId) return x;
              return Object.assign({},x,{sub:(x.sub||[]).filter(function(s){return s.id!==subId;})});
            });
          });
        }).catch(function(err){
          toast((err&&err.message)||'Не удалось удалить пункт чек-листа',null,'warn');
        });
      },
      addCom:function(taskId, text){
        var cur=tasksRef.current.find(function(x){return x.id===taskId;});
        if(!cur) return Promise.resolve();
        var com={id:newComId(),who:meRef.current,ts:Date.now(),text:text};
        var author=(membersRef.current[meRef.current]||{}).short||'Сотрудник';
        return ensureTaskExistsInFb(taskId).then(function(){
          var u={};
          u['tasks/'+fbTaskKey(taskId)+'/comments/'+com.id]=com;
          u['tasks/'+fbTaskKey(taskId)+'/updatedAt']=Date.now();
          return fbCommit(u,{type:'comment',text:author+' — комментарий в «'+cur.title+'»'});
        }).then(function(){
          setTasks(function(ts){
            return ts.map(function(x){
              if(x.id!==taskId) return x;
              if((x.coms||[]).some(function(c){return c.id===com.id;})) return x;
              return Object.assign({},x,{coms:(x.coms||[]).concat([com])});
            });
          });
        }).catch(function(err){
          toast((err&&err.message)||'Не удалось отправить комментарий',null,'warn');
        });
      },
      delCom:function(taskId, comId){
        return ensureTaskExistsInFb(taskId).then(function(){
          var u={};
          u['tasks/'+fbTaskKey(taskId)+'/comments/'+fbSafeKey(comId)]=null;
          u['tasks/'+fbTaskKey(taskId)+'/updatedAt']=Date.now();
          return fbCommit(u);
        }).then(function(){
          setTasks(function(ts){
            return ts.map(function(x){
              if(x.id!==taskId) return x;
              return Object.assign({},x,{coms:(x.coms||[]).filter(function(c){return c.id!==comId;})});
            });
          });
        }).catch(function(err){
          toast((err&&err.message)||'Не удалось удалить комментарий',null,'warn');
        });
      },
      toggleType:function(taskId, typeId){
        var cur=tasksRef.current.find(function(x){return x.id===taskId;});
        if(!cur) return Promise.resolve();
        var has=(cur.types||[]).includes(typeId);
        return ensureTaskExistsInFb(taskId).then(function(){
          var u={};
          u['tasks/'+fbTaskKey(taskId)+'/typesMap/'+fbSafeKey(typeId)]=has?null:true;
          u['tasks/'+fbTaskKey(taskId)+'/updatedAt']=Date.now();
          return fbCommit(u);
        }).then(function(){
          setTasks(function(ts){
            return ts.map(function(x){
              if(x.id!==taskId) return x;
              var types=x.types||[];
              return Object.assign({},x,{
                types:has?types.filter(function(k){return k!==typeId;}):(types.includes(typeId)?types:types.concat([typeId]))
              });
            });
          });
        }).catch(function(err){
          toast((err&&err.message)||'Не удалось изменить типы задачи',null,'warn');
        });
      },
      addAttachments:function(taskId, addedList){
        if(!addedList||!addedList.length) return Promise.resolve();
        var normalized=addedList.map(function(a){
          return Object.assign({},a,{id:fbSafeKey(a.id||newAttId())});
        });
        return ensureTaskExistsInFb(taskId).then(function(){
          var u={};
          normalized.forEach(function(a){
            u['tasks/'+fbTaskKey(taskId)+'/attachments/'+a.id]=fbClean(a);
          });
          u['tasks/'+fbTaskKey(taskId)+'/updatedAt']=Date.now();
          return fbCommit(u);
        }).then(function(){
          setTasks(function(ts){
            return ts.map(function(x){
              if(x.id!==taskId) return x;
              var curAtts=(x.attachments||[]).slice();
              normalized.forEach(function(a){
                if(!curAtts.some(function(ex){return ex.id===a.id;})) curAtts.push(a);
              });
              return Object.assign({},x,{attachments:curAtts});
            });
          });
          toast('Фото прикреплено');
        }).catch(function(err){
          toast((err&&err.message)||'Не удалось прикрепить фото',null,'warn');
        });
      }
    };
  },[]);

  /* ===== ОСНОВНЫЕ ДЕЙСТВИЯ С ЗАДАЧАМИ (ПОДТВЕРЖДЁННЫЕ) ===== */
  var moveTo=function(id,col){
    var t=tasksRef.current.find(function(x){return x.id===id;});
    if(!t||t.col===col) return Promise.resolve();
    var ct=(colsOf(t.board||'main').find(function(c){return c.id===col;})||{t:'?'}).t;
    var toDone=col===doneCol(t.board||'main');
    var logSpec=toDone
      ? {type:'done',text:'«'+t.title+'» — готово'}
      : {type:'move',text:'«'+t.title+'» → '+ct};
    return fbPatchExistingTask(id,{col:col},logSpec).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return x.id===id?Object.assign({},x,{col:col}):x;});
      });
      if(toDone){
        toast('Готово: «'+(t.title.length>28?t.title.slice(0,28)+'…':t.title)+'»');
        if(t.repeat!=='none') spawnRepeat(Object.assign({},t,{col:col}));
      } else {
        toast('Перенесено в «'+ct+'»');
      }
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось переместить задачу',null,'warn');
    });
  };

  var toggleDone=function(id){
    var t=tasksRef.current.find(function(x){return x.id===id;});
    if(!t) return Promise.resolve();
    var b=t.board||'main';
    var dc=doneCol(b);
    if(t.col!==dc){
      return fbPatchExistingTask(id,{prevCol:t.col,col:dc},{type:'done',text:'«'+t.title+'» — готово'}).then(function(){
        setTasks(function(ts){
          return ts.map(function(x){return x.id===id?Object.assign({},x,{prevCol:x.col,col:dc}):x;});
        });
        toast('Готово: «'+(t.title.length>28?t.title.slice(0,28)+'…':t.title)+'»');
        if(t.repeat!=='none') spawnRepeat(Object.assign({},t,{col:dc}));
      }).catch(function(err){
        toast((err&&err.message)||'Не удалось завершить задачу',null,'warn');
      });
    } else {
      var cols=colsOf(b);
      var back=(t.prevCol&&t.prevCol!==dc&&cols.some(function(c){return c.id===t.prevCol;}))?t.prevCol:cols[0].id;
      return moveTo(id,back);
    }
  };
  var toggleDoneRef=useRef(null);
  toggleDoneRef.current=toggleDone;

  var ctx=useMemo(function(){
    return {channels:channels,members:members,me:me,now:now,
      toggleTimer:toggleTimer,resetTimer:resetTimer,
      toggleDone:function(id){return toggleDoneRef.current&&toggleDoneRef.current(id);},
      taskOps:taskOps,
      projects:projects,taskTypes:taskTypes,cardFields:cardFields};
  },[channels,members,me,now,tasks,projects,taskTypes,cardFields,taskOps]);

  var dayDrop=function(id,bucket){
    var t=tasksRef.current.find(function(x){return x.id===id;});
    if(!t) return;
    if(bucket==='done'){moveTo(id,doneCol(t.board||'main'));return;}
    if(bucket==='over'){toast('Нельзя запланировать в прошлое');return;}
    var off={today:0,tomorrow:1,week:4,later:10}[bucket];
    var nd=iso(addDays(off));
    var bl=(DAY_BUCKETS.find(function(b){return b.id===bucket;})||{}).t;
    fbPatchExistingTask(id,{due:nd},{type:'move',text:'«'+t.title+'» → '+bl}).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return x.id===id?Object.assign({},x,{due:nd}):x;});
      });
      toast('Дедлайн: '+bl.toLowerCase()+(bucket==='week'||bucket==='later'?' ('+fmt(pdate(nd))+')':''));
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось изменить дедлайн',null,'warn');
    });
  };

  var togglePin=function(id){
    var t=tasksRef.current.find(function(x){return x.id===id;});
    if(!t) return;
    var nextPin=!t.pinned;
    fbPatchExistingTask(id,{pinned:nextPin},{type:'pin',text:'«'+t.title+'» '+(nextPin?'закреплена':'откреплена')}).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return x.id===id?Object.assign({},x,{pinned:nextPin}):x;});
      });
      toast(nextPin?'Задача закреплена 📌':'Задача откреплена');
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось изменить закрепление',null,'warn');
    });
  };

  var toggleFav=function(id){
    var t=tasksRef.current.find(function(x){return x.id===id;});
    if(!t) return;
    var nextFav=!t.fav;
    fbPatchExistingTask(id,{fav:nextFav},{type:'fav',text:'«'+t.title+'» '+(nextFav?'добавлена в избранное':'убрана из избранного')}).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return x.id===id?Object.assign({},x,{fav:nextFav}):x;});
      });
      toast(nextFav?'Добавлено в избранное ⭐':'Убрано из избранного');
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось изменить избранное',null,'warn');
    });
  };

  var createType=function(label,color){
    var colors=['#E5484D','#FF8A00','#E8930C','#0FA36B','#0EA5C6','#2E6BFF','#8B5CF6','#F0447E'];
    var c=color||colors[Math.floor(Math.random()*colors.length)];
    var id='tt'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
    var u={}; u['taskTypes/'+id]={label:label,c:c};
    setTaskTypes(function(tt){var o=Object.assign({},tt);o[id]={label:label,c:c};return o;});
    fbCommit(u,{type:'admin',text:'Создан тип задачи «'+label+'»'}).then(function(){
      toast('Тип «'+label+'» создан');
    }).catch(function(err){
      setTaskTypes(function(tt){var o=Object.assign({},tt);delete o[id];return o;});
      toast((err&&err.message)||'Не удалось создать тип задачи',null,'warn');
    });
    return id;
  };

  // Точечное подтверждённое автосохранение из TaskModal (принимает diff из diffTaskToFbUpdates)
  var autoSave=function(id,diff){
    if(!id||!diff||!diff.hasChanges) return Promise.resolve();
    var cur=tasksRef.current.find(function(x){return x.id===id;});
    if(!cur){
      var err=new Error('Задача удалена');
      err.code='TASK_DELETED';
      return Promise.reject(err);
    }
    var wasDone=isDone(cur);
    var merged=applyTaskDiff(cur,diff);
    return ensureTaskExistsInFb(id).then(function(){
      var logSpec=null;
      if(!wasDone&&isDone(merged)){
        logSpec={type:'done',text:'«'+merged.title+'» — готово'};
      } else if(diff.comDiff&&diff.comDiff.added.length){
        var author=(membersRef.current[meRef.current]||{}).short||'Сотрудник';
        logSpec={type:'comment',text:author+' — комментарий в «'+merged.title+'»'};
      }
      return fbCommit(diff.updates,logSpec);
    }).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return x.id===id?applyTaskDiff(x,diff):x;});
      });
      if(!wasDone&&isDone(merged)&&merged.repeat!=='none'){
        spawnRepeat(merged);
      }
    }).catch(function(err){
      if(err&&err.code!=='TASK_DELETED'){
        toast((err&&err.message)||'Ошибка сохранения изменений',null,'warn');
      }
      throw err;
    });
  };

  var createDraft=function(f){
    var t=normTask(Object.assign({},f,{
      id:nextTaskId(),
      createdAt:Date.now(),
      updatedAt:Date.now()
    }),true);
    var u={}; u['tasks/'+fbTaskKey(t.id)]=taskToFirebase(t);
    return fbCommit(u,{type:'create',text:'Создана «'+t.title+'»'}).then(function(){
      setTasks(function(ts){
        if(ts.some(function(x){return x.id===t.id;})) return ts;
        return [t].concat(ts);
      });
      toast('Задача создана');
      setModal(function(m){return m?Object.assign({},m,{mode:'edit',t:t}):m;});
      return t;
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось создать задачу',null,'warn');
      throw err;
    });
  };

  var patchTask=function(id,patch,okMsg){
    var cur=tasksRef.current.find(function(x){return x.id===id;});
    if(!cur) return Promise.resolve();
    var nextMock=Object.assign({},cur,patch);
    var diff=diffTaskToFbUpdates(id,cur,nextMock);
    if(!diff.hasChanges) return Promise.resolve();
    return ensureTaskExistsInFb(id).then(function(){
      return fbCommit(diff.updates);
    }).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return x.id===id?applyTaskDiff(x,diff):x;});
      });
      if(okMsg) toast(okMsg);
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось сохранить изменение',null,'warn');
    });
  };

  var deleteTask=function(id){
    var t=tasksRef.current.find(function(x){return x.id===id;});
    if(!t) return;
    var u={}; u['tasks/'+fbTaskKey(id)]=null;
    fbCommit(u,{type:'del',text:'Удалена «'+t.title+'»'}).then(function(){
      setTasks(function(ts){return ts.filter(function(x){return x.id!==id;});});
      setModal(null);
      toast('Задача удалена',{label:'Вернуть',fn:function(){
        var ru={}; ru['tasks/'+fbTaskKey(t.id)]=taskToFirebase(t);
        fbCommit(ru,{type:'create',text:'Восстановлена «'+t.title+'»'}).then(function(){
          setTasks(function(ts){
            if(ts.some(function(x){return x.id===t.id;})) return ts;
            return [t].concat(ts);
          });
          toast('Задача восстановлена');
        }).catch(function(err){
          toast((err&&err.message)||'Не удалось восстановить задачу',null,'warn');
        });
      }});
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось удалить задачу',null,'warn');
    });
  };

  // Доступно только в локальном демо-режиме (без Firebase)
  var resetDemo=function(){
    if(fbEnabled){
      toast('Сброс демо-данных отключён в рабочей базе',null,'warn');
      return;
    }
    try{localStorage.removeItem(LS_KEY);}catch(e){}
    var demoTasks=SEED.map(function(t){return normTask(t,false);}).filter(Boolean);
    setTasks(demoTasks); setLog(SEED_LOG);
    setChannels(DEFAULT_CHANNELS); setMembers(DEFAULT_MEMBERS);
    setProjects(DEFAULT_PROJECTS); setTaskTypes(DEFAULT_TASK_TYPES);
    setCardFields(DEFAULT_CARD_FIELDS);
    setScratch(''); setMe('ak');
    resetF(); setSelectedIds([]);
    toast('Демо-данные восстановлены');
  };

  /* быстрые действия на карточке */
  var handleFieldClick=function(field,taskId,e){
    if(field==='types'||field==='due'){
      var tt=tasks.find(function(x){return x.id===taskId;});
      if(tt) openModal({mode:'edit',t:tt});
      return;
    }
    var trig=e?e.currentTarget:null;
    setQuickDD(function(qd){
      if(qd&&qd.field===field&&qd.taskId===taskId) return null;
      return {field:field,taskId:taskId,target:trig};
    });
  };
  var applyQuick=function(value){
    if(!quickDD) return;
    var field=quickDD.field,taskId=quickDD.taskId;
    if(field==='channel'){
      patchTask(taskId,{ch:value},'Команда: '+channels[value].label);
    } else if(field==='assignee'){
      patchTask(taskId,{who:value},'Исполнитель: '+members[value].short);
    } else if(field==='priority'){
      patchTask(taskId,{pr:value},'Приоритет: '+PR[value].label);
    } else if(field==='project'){
      patchTask(taskId,{project:value||null},value?'Проект: '+projects[value].name:'Проект снят');
    } else if(field==='repeat'){
      patchTask(taskId,{repeat:value},'Повтор: '+REPEAT[value].l.toLowerCase());
    }
  };
  var quickOptions=useMemo(function(){
    if(!quickDD) return [];
    if(quickDD.field==='channel') return Object.entries(channels).map(function(e){return {value:e[0],label:e[1].label,color:e[1].c};});
    if(quickDD.field==='assignee') return Object.entries(members).map(function(e){return {value:e[0],label:e[1].name,color:e[1].c};});
    if(quickDD.field==='priority') return [['high','▲ Высокий'],['mid','● Средний'],['low','▽ Низкий']].map(function(e){return {value:e[0],label:e[1],color:PR[e[0]].c};});
    if(quickDD.field==='project'){
      var opts=[{value:null,label:'— Без проекта —',color:'#98A29B'}];
      Object.entries(projects).filter(function(e){return !e[1].archived;}).forEach(function(e){
        opts.push({value:e[0],label:e[1].name,color:e[1].c});
      });
      return opts;
    }
    if(quickDD.field==='repeat') return Object.entries(REPEAT).map(function(e){return {value:e[0],label:e[1].l,color:e[0]==='none'?'#98A29B':'#0EA5C6'};});
    return [];
  },[quickDD,channels,members,projects]);

  /* массовое выделение */
  var toggleSelect=function(id){
    setSelectedIds(function(s){return s.includes(id)?s.filter(function(x){return x!==id;}):s.concat([id]);});
  };
  var clearSelection=function(){setSelectedIds([]);};
  var massMoveTo=function(colOrTitle){
    var targets={};
    tasksRef.current.forEach(function(x){
      if(!selectedIds.includes(x.id)) return;
      var bCols=colsOf(x.board||'main');
      var target=isMineView
        ? bCols.find(function(c){return c.t===colOrTitle;})
        : bCols.find(function(c){return c.id===colOrTitle;});
      if(target&&target.id!==x.col) targets[x.id]=target.id;
    });
    var movedIds=Object.keys(targets);
    if(!movedIds.length){
      toast('Для выбранных задач нет подходящего статуса',null,'warn');
      clearSelection();
      return;
    }
    var nowTs=Date.now(), u={};
    movedIds.forEach(function(id){
      u['tasks/'+fbTaskKey(id)+'/col']=targets[id];
      u['tasks/'+fbTaskKey(id)+'/updatedAt']=nowTs;
    });
    fbCommit(u,{type:'move',text:'Массовый перенос задач: '+movedIds.length}).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return targets[x.id]?Object.assign({},x,{col:targets[x.id]}):x;});
      });
      toast('Перемещено задач: '+movedIds.length);
      clearSelection();
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось переместить задачи',null,'warn');
    });
  };
  var massDelete=function(){
    if(!confirm('Удалить '+selectedIds.length+' задач?')) return;
    var ids=selectedIds.slice();
    var u={};
    ids.forEach(function(id){ u['tasks/'+fbTaskKey(id)]=null; });
    fbCommit(u,{type:'del',text:'Массово удалено задач: '+ids.length}).then(function(){
      setTasks(function(ts){return ts.filter(function(x){return !ids.includes(x.id);});});
      toast('Удалено задач: '+ids.length);
      clearSelection();
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось удалить задачи',null,'warn');
    });
  };
  var massPin=function(){
    var ids=selectedIds.slice();
    var nowTs=Date.now(), u={};
    ids.forEach(function(id){
      u['tasks/'+fbTaskKey(id)+'/pinned']=true;
      u['tasks/'+fbTaskKey(id)+'/updatedAt']=nowTs;
    });
    fbCommit(u,{type:'pin',text:'Закреплено задач: '+ids.length}).then(function(){
      setTasks(function(ts){
        return ts.map(function(x){return ids.includes(x.id)?Object.assign({},x,{pinned:true}):x;});
      });
      toast('Закреплено: '+ids.length);
      clearSelection();
    }).catch(function(err){
      toast((err&&err.message)||'Не удалось закрепить задачи',null,'warn');
    });
  };

  var handleCmdSelect=function(item){
    setCmdOpen(false);
    if(item.kind==='task'){
      var t=tasks.find(function(x){return x.id===item.id;});
      if(t) openModal({mode:'edit',t:t});
    } else if(item.kind==='view') setView(item.id);
    else if(item.kind==='channel'){ setChF([item.id]); if(!isBoardLike) setView('board'); }
    else if(item.kind==='project'){ setPrjF([item.id]); if(!isBoardLike) setView('board'); }
    else if(item.kind==='action'&&item.id==='new') openModal({mode:'new',board:'main'});
  };

  /* фильтры и производные */
  var base=useMemo(function(){
    return tasks.filter(function(t){
      if(chF.length&&!chF.includes(t.ch)) return false;
      if(whoF.length&&!whoF.includes(t.who)) return false;
      if(prjF.length&&!prjF.includes(t.project)) return false;
      if(prF!=='all'&&t.pr!==prF) return false;
      if(q.trim()){
        var s=(t.title+' '+(t.desc||'')).toLowerCase();
        if(!s.includes(q.trim().toLowerCase())) return false;
      }
      return true;
    });
  },[tasks,q,chF,whoF,prjF,prF]);

  var isBoardView=view==='board'||view==='photo'||view==='video';
  var isMineView=view==='mine';
  var isBoardLike=isBoardView||isMineView;
  var bkey=view==='board'?'main':view;

  var dueCounts=useMemo(function(){
    var cnt={today:0,soon:0,week:0,over:0};
    var scoped=base.filter(function(t){
      return isMineView ? t.who===me : (t.board||'main')===bkey;
    });
    scoped.forEach(function(t){
      var dl=daysLeft(t.due);
      if(dl<0&&!isDone(t)) cnt.over++;
      if(isDone(t)) return;
      if(dl===0) cnt.today++;
      if(dl>=0&&dl<=3) cnt.soon++;
      if(dl>=0&&dl<=7) cnt.week++;
    });
    return cnt;
  },[base,isMineView,me,bkey]);

  var visible=useMemo(function(){
    return base.filter(function(t){
      if(dueF==='all') return true;
      var dl=daysLeft(t.due);
      if(dueF==='over') return dl<0&&!isDone(t);
      if(isDone(t)) return false;
      if(dueF==='today') return dl===0;
      if(dueF==='soon') return dl>=0&&dl<=3;
      if(dueF==='week') return dl>=0&&dl<=7;
      return true;
    });
  },[base,dueF]);

  var sortFn=useMemo(function(){
    var fns={
      'due-asc':function(a,b){return a.due.localeCompare(b.due);},
      'due-desc':function(a,b){return b.due.localeCompare(a.due);},
      'pr':function(a,b){return PRW[b.pr]-PRW[a.pr]||a.due.localeCompare(b.due);},
      'ch':function(a,b){return ((channels[a.ch]||{}).label||'').localeCompare((channels[b.ch]||{}).label||'','ru');},
      'who':function(a,b){return ((members[a.who]||{}).short||'').localeCompare((members[b.who]||{}).short||'','ru');},
      'title':function(a,b){return a.title.localeCompare(b.title,'ru');},
      'pinned':function(a,b){return (b.pinned?1:0)-(a.pinned?1:0)||a.due.localeCompare(b.due);}
    };
    return fns[sort]||function(){return 0;};
  },[sort,channels,members]);

  var favCount=useMemo(function(){
    return tasks.filter(function(t){return t.fav&&!isDone(t);}).length;
  },[tasks]);

  var notif=useMemo(function(){
    var open=tasks.filter(function(t){return !isDone(t);});
    return {
      over:open.filter(function(t){return daysLeft(t.due)<0;}).sort(function(a,b){return a.due.localeCompare(b.due);}),
      today:open.filter(function(t){return daysLeft(t.due)===0;}),
      tomorrow:open.filter(function(t){return daysLeft(t.due)===1;})
    };
  },[tasks]);
  var notifCount=notif.over.length+notif.today.length;

  var MINE_COLS=(function(){
    var seen={},out=[];
    Object.keys(BOARD_COLS).forEach(function(b){
      BOARD_COLS[b].forEach(function(c){ if(!seen[c.t]){seen[c.t]=1;out.push(c);} });
    });
    return out;
  })();
  var btAll=useMemo(function(){
    if(isMineView) return tasks.filter(function(t){return t.who===me;});
    return tasks.filter(function(t){return (t.board||'main')===bkey;});
  },[tasks,bkey,isMineView,me]);
  var btVisible=useMemo(function(){
    if(isMineView) return visible.filter(function(t){return t.who===me;});
    return visible.filter(function(t){return (t.board||'main')===bkey;});
  },[visible,bkey,isMineView,me]);
  var btSorted=useMemo(function(){
    var pinned=btVisible.filter(function(t){return t.pinned&&!isDone(t);});
    var rest=btVisible.filter(function(t){return !t.pinned||isDone(t);});
    return pinned.sort(sortFn).concat(rest.sort(sortFn));
  },[btVisible,sortFn]);
  var runningTask=tasks.find(function(t){return t.time&&t.time.run&&(!t.time.who||t.time.who===me);});

  var VIEW_H={board:'Основная доска',photo:'Доска · Фото',video:'Доска · Видео',mine:'Мои задачи',
    fav:'Избранное',cal:'Календарь дедлайнов',stats:'Аналитика',files:'Файлы команды',
    feed:'История изменений',admin:'Админ-панель'};

  var NotifRow=function(t){
    var ch=channels[t.ch]||{c:'#98A29B'};
    return el('button',{key:t.id,className:'bp-row',
      onClick:function(){openModal({mode:'edit',t:t});setNotifOpen(false);}},
      el('span',{className:'dot',style:{background:ch.c}}),
      el('span',{className:'t'},t.title),
      el('span',{className:'d'},daysLeft(t.due)<0?(-daysLeft(t.due))+' д назад':'сегодня')
    );
  };

  var syncBadgeCls='sync-badge'+(fbInitErr?' err':!fbOnline?' off':pendingWrites>0?' busy':'');
  var syncBadgeText=fbInitErr
    ? '⚠ Ошибка синхронизации'
    : !fbSynced
      ? '⏳ Подключение к Firebase…'
      : !fbOnline
        ? '⚠ Нет сети'+(pendingWrites>0?' · в очереди: '+pendingWrites:'')
        : pendingWrites>0
          ? '↻ Сохранение ('+pendingWrites+')…'
          : '☁️ Firebase v'+SCHEMA_VERSION+' · синхронизировано';

  var maintActive=!!(fbEnabled&&maintenance&&maintenance.active);

  /* ===== РЕНДЕР ===== */
  return el(Ctx.Provider,{value:ctx},
    el('div',{className:'app'+(sideOpen?'':' side-closed')},
      el('div',{className:'side-back',onClick:function(){setSideOpen(false);}}),
      el('aside',{className:'side'},
        el('div',{className:'brand'},
          el('div',{className:'logo'},'П'),
          el('div',null,el('b',null,'ПОТОК'),el('span',null,'marketing desk')),
          el('button',{className:'side-x',title:'Закрыть меню',onClick:function(){setSideOpen(false);}},
            el(Icon,{d:IC.x,size:15}))
        ),
        el('nav',{className:'nav'},
          el('button',{className:view==='mine'?'on':'',onClick:function(){goView('mine');}},el(Icon,{d:IC.user}),'Мои задачи',
            tasks.filter(function(t){return t.who===me&&!isDone(t);}).length>0&&
              el('span',{className:'cnt'},tasks.filter(function(t){return t.who===me&&!isDone(t);}).length)),
          el('div',{className:'grp'},'Производство'),
          el('button',{className:view==='photo'?'on':'',onClick:function(){goView('photo');}},el(Icon,{d:IC.camera}),'Фото'),
          el('button',{className:view==='video'?'on':'',onClick:function(){goView('video');}},el(Icon,{d:IC.video}),'Видео'),
          el('div',{className:'grp'},'Остальное'),
          el('button',{className:view==='board'?'on':'',onClick:function(){goView('board');}},el(Icon,{d:IC.board}),'Доска'),
          el('button',{className:view==='fav'?'on':'',onClick:function(){goView('fav');}},el(Icon,{d:IC.star}),'Избранное',
            favCount>0&&el('span',{className:'cnt'},favCount)),
          el('button',{className:view==='cal'?'on':'',onClick:function(){goView('cal');}},el(Icon,{d:IC.cal}),'Календарь'),
          el('button',{className:view==='stats'?'on':'',onClick:function(){goView('stats');}},el(Icon,{d:IC.chart}),'Аналитика'),
          el('button',{className:view==='files'?'on':'',onClick:function(){goView('files');}},el(Icon,{d:IC.folder}),'Файлы'),
          el('button',{className:view==='feed'?'on':'',onClick:function(){goView('feed');}},el(Icon,{d:IC.clock}),'История'),
          el('button',{className:view==='admin'?'on':'',onClick:function(){goView('admin');}},el(Icon,{d:IC.shield}),'Админ-панель')
        ),
        el('div',{className:'sb'},
          el('h5',null,'Проекты'),
          Object.entries(projects).filter(function(e){return !e[1].archived;}).slice(0,6).map(function(e){
            var k=e[0],p=e[1];
            return el('button',{key:k,className:'srow'+(prjF.includes(k)?' on':''),title:p.goal||'Без цели',
              onClick:function(){toggle(k,prjF,setPrjF);if(!isBoardLike)setView('board');}},
              el('span',{className:'dot',style:{background:p.c}}),
              el('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1}},p.name),
              el('span',{className:'cnt'},tasks.filter(function(t){return t.project===k&&!isDone(t);}).length));
          })
        ),
        el('div',{className:'sb'},
          el('h5',null,'Команды'),
          Object.entries(channels).map(function(e){
            var k=e[0],c=e[1];
            return el('button',{key:k,className:'srow'+(chF.includes(k)?' on':''),onClick:function(){toggle(k,chF,setChF);}},
              el('span',{className:'dot',style:{background:c.c}}),c.label,
              el('span',{className:'cnt'},tasks.filter(function(t){return t.ch===k&&!isDone(t);}).length));
          })
        ),
        el('div',{className:'sb'},
          el('h5',null,'Сотрудники'),
          Object.entries(members).map(function(e){
            var k=e[0],m=e[1];
            return el('button',{key:k,className:'srow'+(whoF.includes(k)?' on':''),onClick:function(){toggle(k,whoF,setWhoF);}},
              el(Avatar,{id:k,size:22}),m.short,
              el('span',{className:'cnt'},tasks.filter(function(t){return t.who===k&&!isDone(t);}).length));
          })
        ),
        fbEnabled&&el('div',{className:syncBadgeCls},
          el('span',null,syncBadgeText),
          fbInitErr&&el('button',{type:'button',className:'sync-retry',
            onClick:function(){setFbRetryTick(function(n){return n+1;});}},'Повторить')
        ),
        el('div',{className:'scratch'},
          el('h5',null,el(Icon,{d:IC.note,size:12}),'Заметки'),
          el('textarea',{placeholder:'Быстрые мысли, идеи, список дел…',value:scratch,
            onChange:function(e){setScratch(e.target.value);}})
        ),
        !fbEnabled&&el('button',{className:'reset',onClick:resetDemo},el(Icon,{d:IC.redo,size:13}),'Сбросить демо-данные'),
        el('div',{className:'hotkeys'},
          el('b',null,'N'),' задача · ',el('b',null,'/'),' поиск · ',el('b',null,'Ctrl+K'),' палитра · ',
          el('b',null,'T'),' тема · ',el('b',null,'1–9'),' разделы')
      ),
      el('main',{className:'main'},
        maintActive&&el('div',{className:'maint-banner'},
          el('span',null,'⚠ Идёт обслуживание базы ('+((maintenance&&maintenance.byName)||'администратор')+'). Редактирование задач временно заблокировано.'),
          isCurrentAdmin()&&el('button',{type:'button',className:'btn xs ghost',onClick:function(){goView('admin');}},'Открыть админку')
        ),
        fbEnabled&&!fbOnline&&el('div',{className:'offline-banner'},
          'Нет подключения к Firebase — изменения сохраняются в очередь и отправятся после восстановления интернета'+(pendingWrites>0?' (ожидают: '+pendingWrites+')':'')
        ),
        el('header',{className:'topbar'},
          el('div',{className:'top-left'},
            el('button',{className:'burger',title:sideOpen?'Скрыть меню':'Открыть меню',
              onClick:function(){setSideOpen(function(o){return !o;});}},
              el(Icon,{d:IC.list,size:18,sw:2})),
            el('div',null,
              el('span',{className:'kicker'},el('i'),'Поток · команда маркетинга'),
              el('h1',null,VIEW_H[view],el('em',null,'.'))
            )
          ),
          el('div',{className:'tools'},
            isBoardLike&&el(React.Fragment,null,
              el('label',{className:'search'},
                el(Icon,{d:IC.search,size:15}),
                el('input',{ref:searchRef,placeholder:'Поиск…  ( / )',value:q,onChange:function(e){setQ(e.target.value);}}),
                q&&el('button',{className:'x',onClick:function(){setQ('');}},el(Icon,{d:IC.x,size:13}))
              ),
              el('div',{className:'seg'},
                [['all','Все'],['high','▲ Высокий'],['mid','● Средний'],['low','▽ Низкий']].map(function(e){
                  return el('button',{key:e[0],className:prF===e[0]?'on':'',onClick:function(){setPrF(e[0]);}},e[1]);
                })
              )
            ),
            runningTask&&el('button',{className:'livechip',title:'Открыть задачу',
              onClick:function(){openModal({mode:'edit',t:runningTask});}},
              el('span',{className:'rdot'}),
              el('span',{className:'lct'},runningTask.title),
              el('b',null,fmtDur(elapsed(runningTask,now)))
            ),
            selectedIds.length>0&&el('div',{style:{display:'flex',gap:6,alignItems:'center'}},
              el('span',{style:{font:'600 12px Golos Text',color:'var(--accent)'}},'Выбрано: '+selectedIds.length),
              el('button',{className:'btn xs ghost',onClick:massPin},el(Icon,{d:IC.pin,size:11}),'Закрепить'),
              el('select',{className:'sortsel',style:{padding:'6px 10px',fontSize:11},value:'',
                onChange:function(e){if(e.target.value)massMoveTo(e.target.value);e.target.value='';}},
                el('option',{value:''},'Переместить…'),
                (isMineView?MINE_COLS:colsOf(bkey)).map(function(c){
                  return el('option',{key:c.id,value:isMineView?c.t:c.id},c.t);
                })
              ),
              el('button',{className:'btn xs danger',onClick:massDelete},el(Icon,{d:IC.trash,size:11}),'Удалить'),
              el('button',{className:'btn xs ghost',onClick:clearSelection},'Снять')
            ),
            el('div',{className:'bellwrap'},
              el('button',{className:'iconbtn'+(notifCount>0?' has':''),title:'Уведомления',
                onClick:function(){setNotifOpen(function(o){return !o;});}},
                el(Icon,{d:IC.bell,size:17}),
                notifCount>0&&el('span',{className:'bbadge'},notifCount)),
              notifOpen&&el(React.Fragment,null,
                el('div',{className:'bback',onClick:function(){setNotifOpen(false);}}),
                el('div',{className:'bpanel'},
                  el('div',{className:'bp-head'},el('b',null,'Требуют внимания'),
                    notifCount>0&&el('span',null,notifCount)),
                  notifCount===0&&notif.tomorrow.length===0&&
                    el('div',{className:'bp-empty'},'Всё спокойно — горящих дедлайнов нет 🎉'),
                  notif.over.length>0&&el(React.Fragment,null,
                    el('div',{className:'bp-sec'},'Просрочено'),notif.over.map(NotifRow)),
                  notif.today.length>0&&el(React.Fragment,null,
                    el('div',{className:'bp-sec'},'Сегодня'),notif.today.map(NotifRow)),
                  notif.tomorrow.length>0&&el(React.Fragment,null,
                    el('div',{className:'bp-sec'},'Завтра'),notif.tomorrow.map(NotifRow)),
                  notif.over.length>0&&el('button',{className:'bp-all',onClick:function(){
                    setView('board');setMode('board');setGroup('day');setDueF('over');setNotifOpen(false);
                  }},'Показать просроченные →')
                )
              )
            ),
            el('button',{className:'iconbtn',title:'Настройки карточки',onClick:function(){setShowCardSettings(true);}},
              el(Icon,{d:IC.cog,size:16})),
            el('button',{className:'iconbtn',title:'Command Palette (Ctrl+K)',onClick:function(){setCmdOpen(true);}},
              el(Icon,{d:IC.bolt,size:16})),
            el('button',{className:'iconbtn',title:'Переключить тему (T)',
              onClick:function(){setTheme(function(t){return t==='dark'?'light':'dark';});}},
              el(Icon,{d:theme==='dark'?IC.sun:IC.moon,size:16})),
            el('button',{className:'btn pri',disabled:fbEnabled&&(!fbSynced||maintActive),
              onClick:function(){openModal({mode:'new',board:isBoardView?bkey:'main'});}},
              el(Icon,{d:IC.plus,size:15,sw:2.4}),'Новая задача')
          )
        ),
        hasF&&el('div',{className:'fbar'},
          q.trim()&&el('span',{className:'achip'},el('span',{className:'l'},'Поиск: «'+q.trim()+'»'),
            el('button',{onClick:function(){setQ('');}},el(Icon,{d:IC.x,size:10,sw:2.6}))),
          chF.map(function(k){
            return el('span',{key:k,className:'achip'},
              el('span',{className:'dot',style:{background:(channels[k]||{c:'#999'}).c,width:7,height:7}}),
              el('span',{className:'l'},(channels[k]||{label:k}).label),
              el('button',{onClick:function(){toggle(k,chF,setChF);}},el(Icon,{d:IC.x,size:10,sw:2.6})));
          }),
          whoF.map(function(k){
            return el('span',{key:k,className:'achip'},
              el('span',{className:'dot',style:{background:(members[k]||{c:'#999'}).c,width:7,height:7}}),
              el('span',{className:'l'},(members[k]||{short:k}).short),
              el('button',{onClick:function(){toggle(k,whoF,setWhoF);}},el(Icon,{d:IC.x,size:10,sw:2.6})));
          }),
          prjF.map(function(k){
            return el('span',{key:k,className:'achip'},
              el('span',{className:'dot',style:{background:(projects[k]||{c:'#999'}).c,width:7,height:7}}),
              el('span',{className:'l'},(projects[k]||{name:k}).name),
              el('button',{onClick:function(){toggle(k,prjF,setPrjF);}},el(Icon,{d:IC.x,size:10,sw:2.6})));
          }),
          prF!=='all'&&el('span',{className:'achip'},el('span',{className:'l'},'Приоритет: '+PR[prF].label),
            el('button',{onClick:function(){setPrF('all');}},el(Icon,{d:IC.x,size:10,sw:2.6}))),
          dueF!=='all'&&el('span',{className:'achip'},el('span',{className:'l'},(DUE_OPTS.find(function(d){return d[0]===dueF;})||[])[1]),
            el('button',{onClick:function(){setDueF('all');}},el(Icon,{d:IC.x,size:10,sw:2.6}))),
          el('button',{className:'achip clear',onClick:resetF},'Сбросить всё')
        ),
        fbEnabled&&!fbSynced
          ? el('div',{className:'nothing'},
              el('b',null,fbInitErr?'Нет доступа к базе':'Синхронизация с Firebase…'),
              fbInitErr
                ? el(React.Fragment,null,
                    el('div',{style:{marginBottom:12}},fbInitErr),
                    el('button',{className:'btn pri sm',onClick:function(){setFbRetryTick(function(n){return n+1;});}},'Повторить подключение'))
                : 'Загружаем актуальные задачи команды')
          : el(React.Fragment,null,
              isBoardLike&&el(React.Fragment,null,
                el('div',{className:'ctrl'},
                  el('div',{className:'vseg'},
                    el('button',{className:mode==='board'?'on':'',onClick:function(){setMode('board');}},el(Icon,{d:IC.kanban,size:13}),'Доска'),
                    el('button',{className:mode==='list'?'on':'',onClick:function(){setMode('list');}},el(Icon,{d:IC.list,size:13}),'Список')
                  ),
                  el('div',{className:'vseg',title:'Группировка колонок'},
                    el('button',{className:group==='status'?'on':'',onClick:function(){setGroup('status');}},'По статусу'),
                    el('button',{className:group==='day'?'on':'',onClick:function(){setGroup('day');}},'По дням')
                  ),
                  el('div',{className:'fchips'},
                    DUE_OPTS.map(function(e){
                      return el('button',{key:e[0],className:'fchip'+(dueF===e[0]?' on':''),onClick:function(){setDueF(e[0]);}},
                        e[1],e[0]!=='all'&&dueCounts[e[0]]>0&&el('b',null,dueCounts[e[0]]));
                    })
                  ),
                  el('span',{style:{flex:1}}),
                  el('select',{className:'sortsel',value:sort,onChange:function(e){setSort(e.target.value);},title:'Сортировка'},
                    el('option',{value:'pinned'},'Закреплённые сверху'),
                    el('option',{value:'due-asc'},'Дедлайн ↑'),
                    el('option',{value:'due-desc'},'Дедлайн ↓'),
                    el('option',{value:'pr'},'Приоритет'),
                    el('option',{value:'ch'},'Команда'),
                    el('option',{value:'who'},'Исполнитель'),
                    el('option',{value:'title'},'Название')
                  )
                ),
                el('section',{className:'stats'},
                  el(Stat,{lbl:'Открыто',n:btAll.filter(function(t){return !isDone(t);}).length,sub:'из '+btAll.length+(isMineView?' моих':' на доске'),c:'var(--blue)'}),
                  el(Stat,{lbl:'Горит',n:btAll.filter(function(t){return !isDone(t)&&daysLeft(t.due)>=0&&daysLeft(t.due)<=2;}).length,sub:'дедлайн ≤ 2 дней',c:'var(--amber)'}),
                  el(Stat,{lbl:'Просрочено',n:btAll.filter(function(t){return !isDone(t)&&daysLeft(t.due)<0;}).length,
                    sub:btAll.filter(function(t){return !isDone(t)&&daysLeft(t.due)<0;}).length?'требует внимания':'всё по плану',
                    c:'var(--red)',alert:btAll.filter(function(t){return !isDone(t)&&daysLeft(t.due)<0;}).length>0}),
                  el(Stat,{lbl:'Готово',n:btAll.filter(function(t){return isDone(t);}).length,sub:'завершено',c:'var(--green)'}),
                  el('div',{className:'ringbox'},
                    el(Ring,{pct:btAll.length?btAll.filter(function(t){return isDone(t);}).length/btAll.length:0}),
                    el('div',null,el('b',null,isMineView?'Мои задачи':BOARDS[bkey].title),
                      el('small',null,group==='day'?'группировка по дням':'группировка по статусу'))
                  )
                ),
                mode==='board' && btVisible.some(function(t){return t.pinned&&!isDone(t);})&&
                  el('div',{className:'pinned'},
                    el('h3',null,el(Icon,{d:IC.pin,size:13}),'Закреплённые'),
                    el('div',{className:'pinned-grid'},
                      btVisible.filter(function(t){return t.pinned&&!isDone(t);}).map(function(t){
                        return el(TaskCard,{key:t.id,t:t,
                          onEdit:function(t2){openModal({mode:'edit',t:t2});},
                          onPin:togglePin,onFav:toggleFav,onFieldClick:handleFieldClick,
                          cardFields:cardFields,selected:selectedIds.includes(t.id),onPatch:patchTask,
                          onToggleSelect:toggleSelect,onShiftClick:toggleSelect});
                      })
                    )
                  ),
                mode==='board'
                  ? el(Kanban,{all:btAll,
                      visible:btSorted.filter(function(t){return !t.pinned||isDone(t);}),
                      group:group,hasF:hasF,
                      byTitle:isMineView&&group==='status',
                      noAdd:isMineView,
                      cols:group==='day'?DAY_BUCKETS:(isMineView?MINE_COLS:colsOf(bkey)),
                      onEdit:function(t){openModal({mode:'edit',t:t});},
                      onNew:function(col){openModal({mode:'new',board:bkey,col:col});},
                      onDropCard:function(id,cid){
                        if(group==='day'){dayDrop(id,cid);return;}
                        if(isMineView){
                          var t=tasks.find(function(x){return x.id===id;});
                          if(!t) return;
                          var target=colsOf(t.board||'main').find(function(c){return c.t===cid;});
                          if(target) moveTo(id,target.id);
                          return;
                        }
                        moveTo(id,cid);
                      },
                      onPin:togglePin,onFav:toggleFav,onFieldClick:handleFieldClick,
                      selectedIds:selectedIds,onToggleSelect:toggleSelect,onShiftClick:toggleSelect,
                      onPatch:patchTask})
                  : btSorted.length>0
                    ? (group==='status'
                      ? el('div',{className:'ltab'},
                          el('div',{className:'lrow lhead'},
                            el('div',null,'Задача'),el('div',null,'Канал'),el('div',null,'Исполнитель'),
                            el('div',null,'Дедлайн'),el('div',null,'Прогресс'),el('div',null,'Статус')),
                          btSorted.map(function(t){
                            return el(TaskRow,{key:t.id,t:t,
                              onEdit:function(t2){openModal({mode:'edit',t:t2});},onMove:moveTo});
                          })
                        )
                      : DAY_BUCKETS.map(function(b,gi){
                          var list=btSorted.filter(function(t){return bucketOf(t)===b.id;});
                          if(!list.length) return null;
                          return el('div',{key:b.id,className:'mgroup',style:{animationDelay:(gi*60)+'ms'}},
                            el('div',{className:'mgt'},
                              el('span',{className:'col-dot',style:{background:b.c}}),
                              el('h4',null,b.t),el('span',{className:'n'},list.length)),
                            el('div',{className:'ltab'},
                              list.map(function(t){
                                return el(TaskRow,{key:t.id,t:t,
                                  onEdit:function(t2){openModal({mode:'edit',t:t2});},onMove:moveTo});
                              })
                            )
                          );
                        }))
                    : null,
                btSorted.length===0&&el('div',{className:'nothing'},
                  el('b',null,'Ничего не нашлось'),'Попробуйте изменить фильтры или поисковый запрос')
              ),
              view==='fav'&&el(FavoritesView,{tasks:tasks,
                onEdit:function(t){openModal({mode:'edit',t:t});},onMove:moveTo}),
              view==='cal'&&el(CalendarView,{tasks:tasks,
                onEdit:function(t){openModal({mode:'edit',t:t});},
                onNew:function(d){openModal({mode:'new',board:'main',due:d});}}),
              view==='stats'&&el(StatsView,{tasks:tasks}),
              view==='files'&&el(FilesView,{tasks:tasks,
                onOpenTask:function(t){openModal({mode:'edit',t:t});},toast:toast}),
              view==='feed'&&el(FeedView,{log:log,onClear:function(){
                fbCommit({log:null}).then(function(){
                  setLog([]);
                  toast('История очищена');
                }).catch(function(err){
                  toast((err&&err.message)||'Не удалось очистить историю',null,'warn');
                });
              }}),
              view==='admin'&&((members[me]||{}).role==='admin'
                ? el(AdminView,{tasks:tasks,setTasks:setTasks,channels:channels,setChannels:setChannels,
                    members:members,setMembers:setMembers,me:me,setMe:setMe,
                    projects:projects,setProjects:setProjects,taskTypes:taskTypes,setTaskTypes:setTaskTypes,
                    setChF:setChF,setWhoF:setWhoF,toast:toast,resetDemo:resetDemo,
                    authUser:authUser,onSignOut:onSignOut,
                    fbEnabled:fbEnabled,maintenance:maintenance,toggleMaintenance:toggleMaintenance,
                    fbCommit:fbCommit,fbFetchFreshTasks:fbFetchFreshTasks,
                    fbImportBackup:fbImportBackup,fbClearAllTasks:fbClearAllTasks})
                : el(LockScreen,{authUser:authUser,onSignOut:onSignOut}))
            )
      ),
      modal&&el(TaskModal,{key:modal.k,
        init:modal.mode==='edit'?modal.t:null,
        live:modal.mode==='edit'?(tasks.find(function(x){return x.id===modal.t.id;})||null):null,
        defaultBoard:modal.board,defaultCol:modal.col,defaultDue:modal.due,
        onClose:function(){setModal(null);},
        onDelete:deleteTask,
        createType:createType,onAutoSave:autoSave,onCreate:createDraft,
        maintenance:maintActive}),
      showCardSettings&&el(CardSettings,{cardFields:cardFields,setCardFields:setCardFields,
        onClose:function(){setShowCardSettings(false);}}),
      cmdOpen&&el(CommandPalette,{tasks:tasks,channels:channels,projects:projects,
        onSelect:handleCmdSelect,onClose:function(){setCmdOpen(false);}}),
      quickDD&&el(QuickDropdown,{target:quickDD.target,options:quickOptions,
        currentValue:(tasks.find(function(t){return t.id===quickDD.taskId;})||{})[{channel:'ch',assignee:'who',priority:'pr',project:'project',repeat:'repeat'}[quickDD.field]||quickDD.field],
        onSelect:applyQuick,onClose:function(){setQuickDD(null);}}),
      el('div',{className:'toasts'},
        toasts.map(function(t){
          return el('div',{key:t.id,className:'toast'+(t.type==='warn'?' warn':'')},
            el('span',{className:'tdot'}),t.msg,
            t.action&&el('button',{className:'tact',onClick:function(){t.action.fn();killToast(t.id);}},t.action.label));
        })
      )
    )
  );
}

console.log('✓ 09-app.js загружен');
