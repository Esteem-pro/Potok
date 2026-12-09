// js/06-views2.js
// Календарь, Аналитика, Файлы, Админ-панель (с режимом обслуживания и подтверждённой записью)

var el = React.createElement;

/* ================= КАЛЕНДАРЬ ================= */
function CalendarView(props){
  var tasks=props.tasks, onEdit=props.onEdit, onNew=props.onNew;
  var ctx=useCtx(), channels=ctx.channels;
  var st=useState(function(){var d=today();return {y:d.getFullYear(),m:d.getMonth()};});
  var cur=st[0], setCur=st[1];
  var shift=function(n){setCur(function(c){var d=new Date(c.y,c.m+n,1);return {y:d.getFullYear(),m:d.getMonth()};});};
  var first=new Date(cur.y,cur.m,1);
  var off=(first.getDay()+6)%7;
  var dim=new Date(cur.y,cur.m+1,0).getDate();
  var start=new Date(cur.y,cur.m,1-off);
  var rows=Math.ceil((off+dim)/7);
  var cells=[];
  for(var i=0;i<rows*7;i++){var dd=new Date(start);dd.setDate(start.getDate()+i);cells.push(dd);}
  var byDay=function(d){return tasks.filter(function(t){return t.due===iso(d);});};
  var monthN=tasks.filter(function(t){var d=pdate(t.due);return d.getMonth()===cur.m&&d.getFullYear()===cur.y;}).length;
  var pluralDeadline=function(n){
    var m10=n%10, m100=n%100;
    if(m10===1&&m100!==11) return 'дедлайн';
    if(m10>=2&&m10<=4&&(m100<12||m100>14)) return 'дедлайна';
    return 'дедлайнов';
  };

  return el('div',{className:'cal'},
    el('div',{className:'cal-head'},
      el('button',{className:'cal-nav',title:'Предыдущий месяц',onClick:function(){shift(-1);}},el(Icon,{d:IC.left,size:15})),
      el('button',{className:'cal-nav',title:'Следующий месяц',onClick:function(){shift(1);}},el(Icon,{d:IC.right,size:15})),
      el('h3',null,MONTHS[cur.m]+' '+cur.y),
      el('span',{className:'cal-cnt'},monthN+' '+pluralDeadline(monthN)+' в месяце'),
      el('div',{className:'legend'},
        Object.values(channels).map(function(c){
          return el('span',{key:c.label},el('span',{className:'dot',style:{background:c.c}}),c.label);
        })
      )
    ),
    el('div',{className:'cal-grid'},
      DOW.map(function(d,i){return el('div',{key:d,className:'cal-dow'+(i>=5?' we':'')},d);}),
      cells.map(function(d,i){
        var evs=byDay(d), out=d.getMonth()!==cur.m, isT=iso(d)===iso(today()), wk=i%7>=5;
        return el('div',{
          key:i,
          className:'cal-cell'+(out?' out':'')+(isT?' today':'')+(wk?' wk':''),
          title:'Клик — новая задача на эту дату',
          onClick:function(){onNew(iso(d));}
        },
          el('span',{className:'dn'},d.getDate()),
          evs.slice(0,3).map(function(t){
            var ch=channels[t.ch]||{c:'#98A29B'};
            return el('button',{
              key:t.id,
              className:'ev'+(isDone(t)?' done':''),
              style:{background:cmix(ch.c,16),borderLeftColor:ch.c,color:ch.c},
              title:t.title,
              onClick:function(e){e.stopPropagation();onEdit(t);}
            },el('b',null,t.title));
          }),
          evs.length>3&&el('div',{className:'more'},'+'+(evs.length-3)+' ещё')
        );
      })
    )
  );
}

/* ================= АНАЛИТИКА ================= */
function StatsView(props){
  var tasks=props.tasks;
  var ctx=useCtx(), channels=ctx.channels, members=ctx.members, projects=ctx.projects;
  var st=useState('all'), bf=st[0], setBf=st[1];
  var ts=bf==='all'?tasks:tasks.filter(function(t){return (t.board||'main')===bf;});
  var total=ts.length;
  var done=ts.filter(function(t){return isDone(t);}).length;
  var open=ts.filter(function(t){return !isDone(t);});
  var overdue=open.filter(function(t){return daysLeft(t.due)<0;}).length;

  var byChannel=Object.entries(channels).map(function(e){
    return {k:e[0],c:e[1],v:ts.filter(function(t){return t.ch===e[0]&&!isDone(t);}).length};
  }).sort(function(a,b){return b.v-a.v;});
  var maxCh=Math.max.apply(null,byChannel.map(function(x){return x.v;}).concat([1]));

  var byMember=Object.entries(members).map(function(e){
    return {k:e[0],m:e[1],open:ts.filter(function(t){return t.who===e[0]&&!isDone(t);}).length};
  }).sort(function(a,b){return b.open-a.open;});
  var maxM=Math.max.apply(null,byMember.map(function(x){return x.open;}).concat([1]));

  var byProject=Object.entries(projects).filter(function(e){return !e[1].archived;}).map(function(e){
    return {k:e[0],p:e[1],
      open:ts.filter(function(t){return t.project===e[0]&&!isDone(t);}).length,
      done:ts.filter(function(t){return t.project===e[0]&&isDone(t);}).length};
  }).sort(function(a,b){return (b.open+b.done)-(a.open+a.done);});
  var maxP=Math.max.apply(null,byProject.map(function(x){return x.open+x.done;}).concat([1]));

  var pr=[['high','#E5484D','Высокий'],['mid','#E8930C','Средний'],['low','#5BA26B','Низкий']].map(function(e){
    return {l:e[2],c:e[1],v:open.filter(function(t){return t.pr===e[0];}).length};
  });

  var days=[];
  for(var i=0;i<14;i++){
    var d=addDays(i-13);
    days.push({d:d,v:ts.filter(function(t){return isDone(t)&&t.due===iso(d);}).length});
  }
  var maxD=Math.max.apply(null,days.map(function(x){return x.v;}).concat([1]));

  var onSt=useState(false), on=onSt[0], setOn=onSt[1];
  useEffect(function(){var t=setTimeout(function(){setOn(true);},80);return function(){clearTimeout(t);};},[]);

  return el(React.Fragment,null,
    el('div',{className:'vtool'},
      el('span',null,'Сводка по задачам команды'),
      el('div',{className:'fchips'},
        [['all','Все доски'],['main','Основная'],['photo','Фото'],['video','Видео']].map(function(e){
          return el('button',{key:e[0],className:'fchip'+(bf===e[0]?' on':''),onClick:function(){setBf(e[0]);}},e[1]);
        })
      )
    ),
    el('section',{className:'stats'},
      el(Stat,{lbl:'Всего задач',n:total,sub:'в выбранном срезе',c:'var(--ink)'}),
      el(Stat,{lbl:'Готово',n:done,sub:total?Math.round(done/total*100)+'% от плана':'—',c:'var(--green)'}),
      el(Stat,{lbl:'Открыто',n:open.length,sub:'требуют работы',c:'var(--blue)'}),
      el(Stat,{lbl:'Просрочено',n:overdue,sub:overdue?'разберитесь сегодня':'чисто',c:'var(--red)',alert:overdue>0})
    ),
    el('div',{className:'agrid'},
      el('div',{className:'panel',style:{animationDelay:'60ms'}},
        el('h4',null,'Открытые задачи по командам'),
        byChannel.map(function(x){
          return el('div',{className:'arow',key:x.k},
            el('span',{className:'al',style:{color:x.c.c}},x.c.label),
            el(Bar,{pct:x.v/maxCh*100,c:x.c.c}),
            el('span',{className:'av'},x.v)
          );
        })
      ),
      el('div',{className:'panel',style:{animationDelay:'120ms'}},
        el('h4',null,'Нагрузка сотрудников'),
        byMember.map(function(x){
          return el('div',{className:'arow',key:x.k},
            el(Avatar,{id:x.k,size:22}),
            el('span',{className:'al'},x.m.short),
            el(Bar,{pct:x.open/maxM*100,c:x.m.c}),
            el('span',{className:'av'},x.open)
          );
        }),
        el('div',{className:'pnote'},'Открытые задачи на человека · всего готово: '+done)
      ),
      el('div',{className:'panel',style:{animationDelay:'180ms'}},
        el('h4',null,'Приоритеты открытых задач'),
        el('div',{className:'drow'},
          el(Donut,{data:pr}),
          el('div',{className:'dleg'},
            pr.map(function(p){
              return el('div',{key:p.l,className:'dleg-r'},
                el('span',{className:'dot',style:{background:p.c}}),p.l,el('b',null,p.v));
            })
          )
        )
      ),
      el('div',{className:'panel',style:{animationDelay:'240ms'}},
        el('h4',null,'Закрыто по дням · 2 недели'),
        el('div',{className:'bars'},
          days.map(function(d,i){
            return el('i',{key:i,className:d.v?'':'z',title:fmt(d.d)+' — '+d.v,
              style:{height:on?Math.max(6,d.v/maxD*100)+'%':'6%',transitionDelay:(i*35)+'ms'}});
          })
        ),
        el('div',{className:'blabels'},
          el('span',null,fmt(days[0].d)),
          el('span',null,'сегодня')
        )
      ),
      el('div',{className:'panel',style:{animationDelay:'300ms',gridColumn:'1/-1'}},
        el('h4',null,'По проектам'),
        byProject.map(function(x){
          var tot=x.open+x.done, pct=tot?x.done/tot*100:0;
          return el('div',{className:'arow',key:x.k},
            el('span',{className:'dot',style:{background:x.p.c,width:10,height:10}}),
            el('span',{className:'al',style:{color:x.p.c}},x.p.name),
            el('div',{className:'track',style:{height:8}},
              el('i',{style:{width:(tot/maxP*100)+'%',background:cmix(x.p.c,30),position:'relative'}},
                el('i',{style:{position:'absolute',left:0,top:0,height:'100%',width:pct+'%',background:x.p.c}})
              )
            ),
            el('span',{className:'av',style:{minWidth:50,textAlign:'right'}},x.open+' / '+x.done)
          );
        })
      )
    )
  );
}

/* ================= ФАЙЛЫ ================= */
function FilesView(props){
  var tasks=props.tasks, onOpenTask=props.onOpenTask, toast=props.toast;
  var ctx=useCtx(), members=ctx.members, taskTypes=ctx.taskTypes;
  var s1=useState(SEED_FILES), files=s1[0], setFiles=s1[1];
  var s2=useState(''), q=s2[0], setQ=s2[1];
  var s3=useState('all'), g=s3[0], setG=s3[1];
  var s4=useState(null), up=s4[0], setUp=s4[1];
  var GROUP={mp4:'video',fig:'design',img:'design',xls:'table',doc:'docs',pdf:'docs',zip:'docs'};
  var CHIPS=[['all','Все'],['video','Видео'],['design','Макеты'],['table','Таблицы'],['docs','Документы']];
  var list=files.filter(function(f){
    return (g==='all'||GROUP[f.type]===g) &&
      (!q.trim()||(f.name+' '+(f.types||[]).join(' ')).toLowerCase().includes(q.trim().toLowerCase()));
  });
  var startUpload=function(){
    if(up!==null) return;
    var p=0; setUp(0);
    var iv=setInterval(function(){
      p+=10+Math.random()*16;
      if(p>=100){
        clearInterval(iv); setUp(null);
        setFiles(function(f){
          return [{id:'f'+Date.now(),name:'Баннер_летняя_акция.png',type:'img',size:'2,4 МБ',
            who:'ak',ts:Date.now(),types:['creative']}].concat(f);
        });
        toast('Файл загружен');
      } else setUp(Math.round(p));
    },140);
  };

  return el(React.Fragment,null,
    el('div',{className:'vtool'},
      el('label',{className:'search',style:{width:230}},
        el(Icon,{d:IC.search,size:15}),
        el('input',{placeholder:'Поиск по файлам и типам…',value:q,onChange:function(e){setQ(e.target.value);}}),
        q&&el('button',{className:'x',onClick:function(){setQ('');}},el(Icon,{d:IC.x,size:13}))
      ),
      el('div',{className:'seg',style:{height:'auto'}},
        CHIPS.map(function(e){
          return el('button',{key:e[0],className:g===e[0]?'on':'',onClick:function(){setG(e[0]);}},e[1]);
        })
      ),
      el('span',{style:{flex:1}}),
      up===null
        ? el('button',{className:'btn pri',onClick:startUpload},el(Icon,{d:IC.up,size:15,sw:2.2}),'Загрузить файл')
        : el('div',{className:'uprog'},
            el('div',{className:'track'},el('i',{style:{width:up+'%'}})),
            el('b',null,up+'%')
          )
    ),
    list.length===0
      ? el('div',{className:'nothing'},
          el('b',null,'Файлы не найдены'),'Измените запрос или фильтр типа')
      : el('div',{className:'fgrid'},
          list.map(function(f,i){
            var ft=FT[f.type]||{c:'#98A29B',l:'?'};
            var task=f.task&&tasks.find(function(t){return t.id===f.task;});
            return el('div',{key:f.id,className:'fcard',style:{animationDelay:(i*40)+'ms'},
              onClick:function(){toast('Демо-режим: скачивание недоступно');}},
              el('div',{className:'ftop'},
                el('span',{className:'ftile',style:{background:ft.c}},ft.l),
                el('div',{style:{minWidth:0,flex:1}},
                  el('div',{className:'fname'},f.name),
                  el('div',{className:'fmeta'},f.size+' · '+fmt(new Date(f.ts))+' · '+((members[f.who]||{short:'—'}).short))
                )
              ),
              f.types&&f.types.length>0&&el('div',{className:'ftags'},
                f.types.map(function(tid){
                  var tp=taskTypes[tid]; if(!tp) return null;
                  return el('span',{key:tid,className:'ftag',style:{background:cmix(tp.c,18),color:tp.c}},tp.label);
                })
              ),
              task&&el('button',{className:'flink',onClick:function(e){e.stopPropagation();onOpenTask(task);}},
                el(Icon,{d:IC.board,size:12}),
                'Задача: «'+(task.title.length>26?task.title.slice(0,26)+'…':task.title)+'»'
              )
            );
          })
        )
  );
}

/* ================= АДМИН-ПАНЕЛЬ ================= */
function AdminView(props){
  var tasks=props.tasks,setTasks=props.setTasks,channels=props.channels,setChannels=props.setChannels,
      members=props.members,setMembers=props.setMembers,me=props.me,setMe=props.setMe,
      projects=props.projects,setProjects=props.setProjects,
      taskTypes=props.taskTypes,setTaskTypes=props.setTaskTypes,
      setChF=props.setChF,setWhoF=props.setWhoF,toast=props.toast,resetDemo=props.resetDemo,
      authUser=props.authUser,onSignOut=props.onSignOut,
      fbEnabled=!!props.fbEnabled,
      maintenance=props.maintenance||null,
      toggleMaintenance=props.toggleMaintenance||function(){return Promise.resolve();},
      fbCommit=props.fbCommit||function(){return Promise.resolve();},
      fbFetchFreshTasks=props.fbFetchFreshTasks||function(){return Promise.resolve(tasks);},
      fbImportBackup=props.fbImportBackup||function(){return Promise.resolve();},
      fbClearAllTasks=props.fbClearAllTasks||function(){return Promise.resolve();};

  var sM=useState(''),newM=sM[0],setNewM=sM[1];
  var sC=useState(''),newCh=sC[0],setNewCh=sC[1];
  var sP=useState(''),newPr=sP[0],setNewPr=sP[1];
  var sT=useState(''),newTT=sT[0],setNewTT=sT[1];
  var sCC=useState('#2E6BFF'),chColor=sCC[0],setChColor=sCC[1];
  var sPC=useState('#FF5A2D'),prColor=sPC[0],setPrColor=sPC[1];
  var sTC=useState('#2E6BFF'),ttColor=sTC[0],setTtColor=sTC[1];
  var sCf=useState(null),confirm=sCf[0],setConfirm=sCf[1];
  var sBusy=useState(false),busy=sBusy[0],setBusy=sBusy[1];
  var fileRef=useRef(null);
  var SWATCH=['#E5484D','#FF8A00','#E8930C','#0FA36B','#0EA5C6','#2E6BFF','#8B5CF6','#F0447E','#141B17','#98A29B'];
  var PALETTE=['#FF5A2D','#2E6BFF','#0FA36B','#8B5CF6','#F0447E','#0EA5C6','#E8930C','#5BA26B','#E5484D','#F59E0B'];
  var maintActive=!!(maintenance&&maintenance.active);
  var canDestructive=!fbEnabled||maintActive;

  var failToast=function(err, fallback){
    toast((err&&err.message)||fallback||'Ошибка записи в Firebase',null,'warn');
  };

  var addMember=function(){
    if(busy) return;
    var name=newM.trim(); if(!name){toast('Введите имя сотрудника');return;}
    var parts=name.split(/\s+/);
    var id='u'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
    var ini=parts.map(function(w){return w[0];}).slice(0,2).join('').toUpperCase();
    var short=parts.length>1?parts[0]+' '+parts[1][0]+'.':name;
    var c=PALETTE[Object.keys(members).length%PALETTE.length];
    var mem={name:name,short:short,ini:ini,c:c,role:'member'};
    var u={}; u['members/'+id]=mem;
    setBusy(true);
    fbCommit(u,{type:'admin',text:'Админ: добавлен сотрудник '+name}).then(function(){
      setMembers(function(m){var o=Object.assign({},m);o[id]=mem;return o;});
      setNewM('');
      toast('Сотрудник добавлен: '+name);
    }).catch(function(err){ failToast(err,'Не удалось добавить сотрудника'); })
      .finally(function(){ setBusy(false); });
  };

  var setRole=function(k,role){
    if(busy) return;
    var admins=Object.values(members).filter(function(m){return m.role==='admin';}).length;
    if(members[k].role==='admin'&&role!=='admin'&&admins<=1){
      toast('Должен остаться хотя бы один администратор',null,'warn');
      return;
    }
    var u={}; u['members/'+k+'/role']=role;
    setBusy(true);
    fbCommit(u,{type:'admin',text:'Админ: '+members[k].name+' теперь '+(role==='admin'?'администратор':'участник')}).then(function(){
      setMembers(function(mm){var o=Object.assign({},mm);o[k]=Object.assign({},mm[k],{role:role});return o;});
      toast(role==='admin'?'Права администратора выданы':'Права понижены до участника');
    }).catch(function(err){ failToast(err,'Не удалось изменить роль'); })
      .finally(function(){ setBusy(false); });
  };

  var doDelMember=function(k,target){
    if(busy) return;
    var nm=members[k].name;
    setBusy(true);
    fbFetchFreshTasks().then(function(freshTasks){
      var nowTs=Date.now();
      var u={}; u['members/'+k]=null;
      freshTasks.forEach(function(t){
        if(t.who===k){
          if(target){
            u['tasks/'+fbTaskKey(t.id)+'/who']=target;
            u['tasks/'+fbTaskKey(t.id)+'/updatedAt']=nowTs;
          } else {
            u['tasks/'+fbTaskKey(t.id)]=null;
          }
        }
      });
      return fbCommit(u,{type:'admin',text:'Админ: удалён сотрудник '+nm+(target?' — задачи переданы':'')}).then(function(){
        setTasks(function(ts){
          return target?ts.map(function(t){return t.who===k?Object.assign({},t,{who:target}):t;})
                       :ts.filter(function(t){return t.who!==k;});
        });
        setMembers(function(mm){var o=Object.assign({},mm);delete o[k];return o;});
        setWhoF(function(a){return a.filter(function(x){return x!==k;});});
        if(me===k){setMe(target||Object.keys(members).find(function(x){return x!==k;}));}
        toast('Сотрудник удалён');
      });
    }).catch(function(err){ failToast(err,'Не удалось удалить сотрудника'); })
      .finally(function(){ setBusy(false); });
  };

  var askDelMember=function(k){
    if(busy) return;
    if(Object.keys(members).length<=1){toast('Нельзя удалить последнего сотрудника');return;}
    var admins=Object.values(members).filter(function(m){return m.role==='admin';}).length;
    if(members[k].role==='admin'&&admins<=1){
      toast('Нельзя удалить последнего администратора',null,'warn');return;
    }
    var others=Object.entries(members).filter(function(e){return e[0]!==k;});
    setBusy(true);
    fbFetchFreshTasks().then(function(freshTasks){
      var n=freshTasks.filter(function(t){return t.who===k;}).length;
      setBusy(false);
      if(n===0){doDelMember(k,null);return;}
      setConfirm({kind:'member',id:k,title:'Удалить сотрудника?',
        text:'У '+members[k].name+' осталось задач: '+n+'. Выберите, кому их передать.',
        candidates:others,target:others[0][0]});
    }).catch(function(err){
      setBusy(false);
      failToast(err,'Не удалось проверить задачи сотрудника');
    });
  };

  var addChannel=function(){
    if(busy) return;
    var label=newCh.trim(); if(!label){toast('Введите название команды');return;}
    var id='c'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
    var chObj={label:label,c:chColor};
    var u={}; u['channels/'+id]=chObj;
    setBusy(true);
    fbCommit(u,{type:'admin',text:'Админ: добавлена команда «'+label+'»'}).then(function(){
      setChannels(function(cs){var o=Object.assign({},cs);o[id]=chObj;return o;});
      setNewCh('');
      toast('Команда добавлена: '+label);
    }).catch(function(err){ failToast(err,'Не удалось добавить команду'); })
      .finally(function(){ setBusy(false); });
  };

  var doDelChannel=function(k,target){
    if(busy) return;
    var label=channels[k].label;
    setBusy(true);
    fbFetchFreshTasks().then(function(freshTasks){
      var nowTs=Date.now();
      var u={}; u['channels/'+k]=null;
      freshTasks.forEach(function(t){
        if(t.ch===k){
          if(target){
            u['tasks/'+fbTaskKey(t.id)+'/ch']=target;
            u['tasks/'+fbTaskKey(t.id)+'/updatedAt']=nowTs;
          } else {
            u['tasks/'+fbTaskKey(t.id)]=null;
          }
        }
      });
      return fbCommit(u,{type:'admin',text:'Админ: удалена команда «'+label+'»'}).then(function(){
        setTasks(function(ts){
          return target?ts.map(function(t){return t.ch===k?Object.assign({},t,{ch:target}):t;})
                       :ts.filter(function(t){return t.ch!==k;});
        });
        setChannels(function(cs){var o=Object.assign({},cs);delete o[k];return o;});
        setChF(function(a){return a.filter(function(x){return x!==k;});});
        toast('Команда удалена');
      });
    }).catch(function(err){ failToast(err,'Не удалось удалить команду'); })
      .finally(function(){ setBusy(false); });
  };

  var askDelChannel=function(k){
    if(busy) return;
    if(Object.keys(channels).length<=1){toast('Нельзя удалить последнюю команду');return;}
    var others=Object.entries(channels).filter(function(e){return e[0]!==k;});
    setBusy(true);
    fbFetchFreshTasks().then(function(freshTasks){
      var n=freshTasks.filter(function(t){return t.ch===k;}).length;
      setBusy(false);
      if(n===0){doDelChannel(k,null);return;}
      setConfirm({kind:'channel',id:k,title:'Удалить команду?',
        text:'В команде «'+channels[k].label+'» задач: '+n+'. Выберите команду для переноса.',
        candidates:others,target:others[0][0]});
    }).catch(function(err){
      setBusy(false);
      failToast(err,'Не удалось проверить задачи команды');
    });
  };

  var addProject=function(){
    if(busy) return;
    var name=newPr.trim(); if(!name){toast('Введите название проекта');return;}
    var id='pr'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
    var prObj={name:name,c:prColor,goal:'',archived:false};
    var u={}; u['projects/'+id]=prObj;
    setBusy(true);
    fbCommit(u,{type:'admin',text:'Админ: создан проект «'+name+'»'}).then(function(){
      setProjects(function(ps){var o=Object.assign({},ps);o[id]=prObj;return o;});
      setNewPr('');
      toast('Проект создан: '+name);
    }).catch(function(err){ failToast(err,'Не удалось создать проект'); })
      .finally(function(){ setBusy(false); });
  };

  var delProject=function(k){
    if(busy) return;
    var name=projects[k].name;
    setBusy(true);
    fbFetchFreshTasks().then(function(freshTasks){
      var nowTs=Date.now();
      var n=0;
      var u={}; u['projects/'+k]=null;
      freshTasks.forEach(function(t){
        if(t.project===k){
          n++;
          u['tasks/'+fbTaskKey(t.id)+'/project']=null;
          u['tasks/'+fbTaskKey(t.id)+'/updatedAt']=nowTs;
        }
      });
      return fbCommit(u,{type:'admin',text:'Админ: удалён проект «'+name+'»'}).then(function(){
        setTasks(function(ts){return ts.map(function(t){return t.project===k?Object.assign({},t,{project:null}):t;});});
        setProjects(function(ps){var o=Object.assign({},ps);delete o[k];return o;});
        toast('Проект удалён'+(n?', задачи отвязаны':''));
      });
    }).catch(function(err){ failToast(err,'Не удалось удалить проект'); })
      .finally(function(){ setBusy(false); });
  };

  var toggleArchive=function(k){
    if(busy) return;
    var nextArch=!projects[k].archived;
    var u={}; u['projects/'+k+'/archived']=nextArch;
    setBusy(true);
    fbCommit(u).then(function(){
      setProjects(function(ps){var o=Object.assign({},ps);o[k]=Object.assign({},ps[k],{archived:nextArch});return o;});
      toast(nextArch?'Проект архивирован':'Проект возвращён в активные');
    }).catch(function(err){ failToast(err,'Не удалось обновить проект'); })
      .finally(function(){ setBusy(false); });
  };

  var addTaskType=function(){
    if(busy) return;
    var label=newTT.trim(); if(!label){toast('Введите название типа');return;}
    var id='tt'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
    var ttObj={label:label,c:ttColor};
    var u={}; u['taskTypes/'+id]=ttObj;
    setBusy(true);
    fbCommit(u,{type:'admin',text:'Админ: создан тип задачи «'+label+'»'}).then(function(){
      setTaskTypes(function(tt){var o=Object.assign({},tt);o[id]=ttObj;return o;});
      setNewTT('');
      toast('Тип создан: '+label);
    }).catch(function(err){ failToast(err,'Не удалось создать тип задачи'); })
      .finally(function(){ setBusy(false); });
  };

  var delTaskType=function(k){
    if(busy) return;
    var label=taskTypes[k].label;
    setBusy(true);
    fbFetchFreshTasks().then(function(freshTasks){
      var nowTs=Date.now();
      var u={}; u['taskTypes/'+k]=null;
      freshTasks.forEach(function(t){
        if((t.types||[]).includes(k)){
          u['tasks/'+fbTaskKey(t.id)+'/typesMap/'+fbSafeKey(k)]=null;
          u['tasks/'+fbTaskKey(t.id)+'/updatedAt']=nowTs;
        }
      });
      return fbCommit(u,{type:'admin',text:'Админ: удалён тип задачи «'+label+'»'}).then(function(){
        setTasks(function(ts){return ts.map(function(t){return Object.assign({},t,{types:(t.types||[]).filter(function(x){return x!==k;})});});});
        setTaskTypes(function(tt){var o=Object.assign({},tt);delete o[k];return o;});
        toast('Тип «'+label+'» удалён');
      });
    }).catch(function(err){ failToast(err,'Не удалось удалить тип задачи'); })
      .finally(function(){ setBusy(false); });
  };

  var doExport=function(){
    var data=JSON.stringify({
      schemaVersion:SCHEMA_VERSION,
      exportedAt:Date.now(),
      tasks:tasks,channels:channels,members:members,me:me,
      projects:projects,taskTypes:taskTypes
    },null,2);
    var blob=new Blob([data],{type:'application/json'});
    var a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='potok-backup-'+iso(today())+'.json';
    a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
    fbCommit({},{type:'admin',text:'Админ: экспортирован бэкап данных'}).catch(function(){});
    toast('Бэкап экспортирован');
  };

  var doImport=function(e){
    var file=e.target.files&&e.target.files[0];
    e.target.value='';
    if(!file) return;
    if(!canDestructive){
      toast('Сначала включите режим обслуживания, чтобы исключить правки команды',null,'warn');
      return;
    }
    var reader=new FileReader();
    reader.onload=function(){
      try{
        var p=JSON.parse(reader.result);
        if(!p||!Array.isArray(p.tasks)) throw new Error('Некорректный формат файла бэкапа');
        var impTasks=p.tasks.map(function(t){return normTask(t,false);}).filter(Boolean);
        var nextCh=(p.channels&&Object.keys(p.channels).length)?p.channels:channels;
        var nextMem=(p.members&&Object.keys(p.members).length)?p.members:members;
        var nextPr=p.projects||projects;
        var nextTT=p.taskTypes||taskTypes;
        setBusy(true);
        fbImportBackup({
          tasks:impTasks,
          channels:nextCh,
          members:nextMem,
          projects:nextPr,
          taskTypes:nextTT
        }).then(function(){
          setTasks(impTasks);
          setChannels(nextCh);
          setMembers(nextMem);
          setProjects(nextPr);
          setTaskTypes(nextTT);
          toast('Бэкап успешно импортирован');
        }).catch(function(err){
          failToast(err,'Не удалось импортировать бэкап');
        }).finally(function(){
          setBusy(false);
        });
      }catch(err){
        toast((err&&err.message)||'Не удалось прочитать JSON-файл',null,'warn');
      }
    };
    reader.readAsText(file);
  };

  var handleToggleMaintenance=function(){
    if(busy) return;
    setBusy(true);
    toggleMaintenance(!maintActive).then(function(){
      toast(!maintActive?'Режим обслуживания включён — правки команды приостановлены':'Режим обслуживания выключен — команда может работать');
    }).catch(function(err){
      failToast(err,'Не удалось переключить режим обслуживания');
    }).finally(function(){
      setBusy(false);
    });
  };

  var doConfirm=function(){
    var c=confirm;
    setConfirm(null);
    if(!c) return;
    if(c.kind==='member') doDelMember(c.id,c.candidates?c.target:null);
    if(c.kind==='channel') doDelChannel(c.id,c.candidates?c.target:null);
    if(c.kind==='clear'){
      if(!canDestructive){
        toast('Для очистки задач включите режим обслуживания',null,'warn');
        return;
      }
      setBusy(true);
      fbClearAllTasks().then(function(){
        setTasks([]);
        toast('Все задачи удалены');
      }).catch(function(err){
        failToast(err,'Не удалось очистить задачи');
      }).finally(function(){
        setBusy(false);
      });
    }
  };

  var swatches=function(cur,set){
    return el('div',{className:'swatches'},
      SWATCH.map(function(c){
        return el('button',{key:c,className:'sw'+(cur===c?' on':''),style:{background:c},
          title:c,onClick:function(){set(c);}});
      })
    );
  };

  var activeProjects=Object.entries(projects).filter(function(e){return !e[1].archived;});
  var archivedProjects=Object.entries(projects).filter(function(e){return e[1].archived;});

  return el(React.Fragment,null,
    el('div',{className:'agrid'},
      // Сотрудники и роли
      el('div',{className:'panel apanel'},
        el('h4',null,el(Icon,{d:IC.user,size:14}),'Сотрудники и роли'),
        Object.entries(members).map(function(e){
          var k=e[0],m=e[1];
          return el('div',{key:k,className:'arow2'},
            el(Avatar,{id:k,size:30}),
            el('div',{style:{minWidth:0,flex:1}},
              el('div',{className:'aname'},m.name,k===me&&el('span',{className:'you'},'вы')),
              el('div',{className:'asub'},tasks.filter(function(t){return t.who===k&&!isDone(t);}).length+' открытых задач')
            ),
            el('select',{className:'rolesel',value:m.role||'member',title:'Роль',disabled:busy,
              onChange:function(ev){setRole(k,ev.target.value);}},
              el('option',{value:'admin'},'админ'),
              el('option',{value:'member'},'участник')
            ),
            el('button',{className:'ibtn',title:'Удалить',disabled:busy,onClick:function(){askDelMember(k);}},
              el(Icon,{d:IC.trash,size:14}))
          );
        }),
        el('div',{className:'aadd'},
          el('input',{placeholder:'Имя Фамилия нового сотрудника…',value:newM,disabled:busy,
            onChange:function(e){setNewM(e.target.value);},
            onKeyDown:function(e){if(e.key==='Enter')addMember();}}),
          el('button',{className:'btn pri',style:{height:40},disabled:busy,onClick:addMember},
            el(Icon,{d:IC.plus,size:14,sw:2.4}),'Добавить')
        )
      ),
      // Команды
      el('div',{className:'panel apanel',style:{animationDelay:'60ms'}},
        el('h4',null,el(Icon,{d:IC.board,size:14}),'Команды'),
        Object.entries(channels).map(function(e){
          var k=e[0],c=e[1];
          return el('div',{key:k,className:'arow2'},
            el('span',{className:'dot',style:{background:c.c,width:12,height:12}}),
            el('div',{style:{minWidth:0,flex:1}},
              el('div',{className:'aname'},c.label),
              el('div',{className:'asub'},tasks.filter(function(t){return t.ch===k&&!isDone(t);}).length+' открытых задач')
            ),
            el('button',{className:'ibtn',title:'Удалить',disabled:busy,onClick:function(){askDelChannel(k);}},
              el(Icon,{d:IC.trash,size:14}))
          );
        }),
        el('div',{className:'aadd'},
          el('input',{placeholder:'Название новой команды…',value:newCh,disabled:busy,
            onChange:function(e){setNewCh(e.target.value);},
            onKeyDown:function(e){if(e.key==='Enter')addChannel();}}),
          el('button',{className:'btn pri',style:{height:40},disabled:busy,onClick:addChannel},
            el(Icon,{d:IC.plus,size:14,sw:2.4}),'Добавить')
        ),
        swatches(chColor,setChColor)
      ),
      // Проекты
      el('div',{className:'panel apanel',style:{animationDelay:'120ms',gridColumn:'1/-1'}},
        el('h4',null,el(Icon,{d:IC.target,size:14}),'Проекты'),
        activeProjects.map(function(e){
          var k=e[0],p=e[1];
          return el('div',{key:k,className:'arow2'},
            el('span',{className:'dot',style:{background:p.c,width:12,height:12}}),
            el('div',{style:{minWidth:0,flex:1}},
              el('div',{className:'aname'},p.name),
              el('div',{className:'asub'},tasks.filter(function(t){return t.project===k&&!isDone(t);}).length+' открытых · '+(p.goal||'без цели'))
            ),
            el('button',{className:'ibtn',title:'Архивировать',disabled:busy,onClick:function(){toggleArchive(k);}},
              el(Icon,{d:IC.folder,size:14})),
            el('button',{className:'ibtn',title:'Удалить',disabled:busy,onClick:function(){delProject(k);}},
              el(Icon,{d:IC.trash,size:14}))
          );
        }),
        archivedProjects.length>0&&el(React.Fragment,null,
          el('div',{className:'asub',style:{padding:'8px 8px 4px'}},'Архив'),
          archivedProjects.map(function(e){
            var k=e[0],p=e[1];
            return el('div',{key:k,className:'arow2',style:{opacity:.6}},
              el('span',{className:'dot',style:{background:p.c,width:12,height:12}}),
              el('div',{style:{minWidth:0,flex:1}},
                el('div',{className:'aname'},p.name),
                el('div',{className:'asub'},'в архиве')
              ),
              el('button',{className:'ibtn',title:'Вернуть',disabled:busy,onClick:function(){toggleArchive(k);}},
                el(Icon,{d:IC.redo,size:14}))
            );
          })
        ),
        el('div',{className:'aadd'},
          el('input',{placeholder:'Название нового проекта…',value:newPr,disabled:busy,
            onChange:function(e){setNewPr(e.target.value);},
            onKeyDown:function(e){if(e.key==='Enter')addProject();}}),
          el('button',{className:'btn pri',style:{height:40},disabled:busy,onClick:addProject},
            el(Icon,{d:IC.plus,size:14,sw:2.4}),'Создать')
        ),
        swatches(prColor,setPrColor)
      ),
      // Типы задач
      el('div',{className:'panel apanel',style:{animationDelay:'180ms',gridColumn:'1/-1'}},
        el('h4',null,el(Icon,{d:IC.template,size:14}),'Типы задач'),
        el('p',{className:'asub',style:{marginBottom:10}},'Цветные метки для классификации задач. Можно создавать свои типы.'),
        el('div',{style:{display:'flex',flexWrap:'wrap',gap:8,marginBottom:12}},
          Object.entries(taskTypes).map(function(e){
            var k=e[0],tp=e[1];
            return el('span',{key:k,className:'ttype',style:{background:tp.c}},
              tp.label,
              el('button',{disabled:busy,onClick:function(){delTaskType(k);},title:'Удалить тип',
                style:{border:0,background:'rgba(255,255,255,.3)',borderRadius:'50%',width:14,height:14,
                  display:'grid',placeItems:'center',cursor:'pointer',color:'#fff',marginLeft:4}},
                el(Icon,{d:IC.x,size:9}))
            );
          })
        ),
        el('div',{className:'aadd'},
          el('input',{placeholder:'Название нового типа…',value:newTT,disabled:busy,
            onChange:function(e){setNewTT(e.target.value);},
            onKeyDown:function(e){if(e.key==='Enter')addTaskType();}}),
          el('button',{className:'btn pri',style:{height:40},disabled:busy,onClick:addTaskType},
            el(Icon,{d:IC.plus,size:14,sw:2.4}),'Создать тип')
        ),
        swatches(ttColor,setTtColor)
      ),
      // Аккаунт
      el('div',{className:'panel apanel',style:{gridColumn:'1/-1',animationDelay:'240ms'}},
        el('h4',null,el(Icon,{d:IC.shield,size:14}),'Аккаунт и доступ'),
        el('p',{className:'asub',style:{marginBottom:12}},'Вход — через Google-аккаунт. Роли меняются в списке «Сотрудники и роли» выше.'),
        authUser&&el('div',{className:'arow2'},
          authUser.photoURL
            ? el('img',{src:authUser.photoURL,alt:'',style:{width:30,height:30,borderRadius:'50%'}})
            : el(Avatar,{id:me,size:30}),
          el('div',{style:{minWidth:0,flex:1}},
            el('div',{className:'aname'},authUser.displayName||authUser.email),
            el('div',{className:'asub'},authUser.email+' · роль: '+(((members[me]||{}).role==='admin')?'администратор':'пользователь'))
          ),
          el('button',{className:'btn ghost sm',onClick:onSignOut},'Выйти')
        )
      ),
      // Данные и режим обслуживания
      el('div',{className:'panel apanel',style:{gridColumn:'1/-1',animationDelay:'360ms'}},
        el('h4',null,el(Icon,{d:IC.folder,size:14}),'Данные и резервные копии'),
        el('div',{className:'adata'},
          el('div',null,el('b',null,tasks.length),'задач'),
          el('div',null,el('b',null,Object.keys(members).length),'сотрудников'),
          el('div',null,el('b',null,Object.keys(channels).length),'команд'),
          el('div',null,el('b',null,Object.keys(projects).length),'проектов'),
          el('div',null,el('b',null,Object.keys(taskTypes).length),'типов'),
          fbEnabled&&el('div',null,el('b',null,'v'+SCHEMA_VERSION),'схема БД')
        ),
        fbEnabled&&el('div',{className:'maint-box'+(maintActive?' on':'')},
          el('div',{style:{flex:1,minWidth:0}},
            el('b',null,maintActive?'Режим обслуживания активен':'Защищённый режим обслуживания'),
            el('div',{className:'asub'},maintActive
              ? 'Запись для команды временно заблокирована. Сейчас можно безопасно импортировать бэкап или очистить задачи.'
              : 'Полный импорт бэкапа и массовая очистка базы доступны только в режиме обслуживания, чтобы не перезаписать работу коллег.')
          ),
          el('button',{className:'btn sm '+(maintActive?'pri':'ghost'),disabled:busy,onClick:handleToggleMaintenance},
            maintActive?'Завершить обслуживание':'Включить обслуживание')
        ),
        el('div',{className:'abtns'},
          el('button',{className:'btn ghost',disabled:busy,onClick:doExport},el(Icon,{d:IC.up,size:14}),'Экспорт JSON'),
          el('button',{className:'btn ghost',disabled:busy||!canDestructive,
            title:canDestructive?'Восстановить базу из JSON-бэкапа':'Сначала включите режим обслуживания',
            onClick:function(){fileRef.current&&fileRef.current.click();}},
            el(Icon,{d:IC.right,size:14}),'Импорт JSON'),
          el('input',{ref:fileRef,type:'file',accept:'application/json,.json',style:{display:'none'},onChange:doImport}),
          el('button',{className:'btn danger',disabled:busy||!canDestructive,
            title:canDestructive?'Удалить все задачи':'Сначала включите режим обслуживания',
            onClick:function(){
              setConfirm({kind:'clear',title:'Удалить все задачи?',
                text:'Будет удалено задач: '+tasks.length+'. Действие необратимо (без бэкапа).'});
            }},el(Icon,{d:IC.trash,size:14}),'Очистить задачи'),
          !fbEnabled&&el('button',{className:'btn danger',disabled:busy,onClick:resetDemo},
            el(Icon,{d:IC.redo,size:14}),'Сбросить демо')
        )
      )
    ),
    // Подтверждение
    confirm&&el('div',{className:'overlay',onMouseDown:function(e){if(e.target===e.currentTarget)setConfirm(null);}},
      el('div',{className:'modal sm'},
        el('h3',null,confirm.title),
        el('p',{className:'mtext'},confirm.text),
        confirm.candidates&&el('div',{className:'f'},
          el('label',null,'Передать задачи'),
          el('select',{value:confirm.target,onChange:function(e){setConfirm(function(c){return Object.assign({},c,{target:e.target.value});});}},
            confirm.candidates.map(function(e){
              return el('option',{key:e[0],value:e[0]},e[1].name||e[1].label);
            })
          )
        ),
        el('div',{className:'mfoot'},
          el('span',{style:{flex:1}}),
          el('button',{className:'btn ghost',onClick:function(){setConfirm(null);}},'Отмена'),
          el('button',{className:'btn danger',onClick:doConfirm},'Удалить')
        )
      )
    )
  );
}

console.log('✓ 06-views2.js загружен');
