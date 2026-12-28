from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np,pandas as pd,json
D=Path('docs/lr4')
read=lambda f:json.loads((D/(f+'.json')).read_text())
df=lambda f:pd.read_csv(D/(f+'.tsv'),sep='\t')
teal='#00796b';blue='#295682';orange='#bd5928'
def draw():
 global fig,ax
 fig,ax=plt.subplots(figsize=(8,3.35),layout='constrained')
 ax.spines[['top','right']].set_visible(False)
 ax.grid(axis='y',alpha=.23);ax.set_axisbelow(True)
def save(n,x,y):
 ax.set(xlabel=x,ylabel=y)
 fig.savefig(D/(str(n)+'.png'),dpi=170);plt.close(fig)
def box(n,values,labels,x,y):
 draw();ax.boxplot(values,tick_labels=labels,showmeans=True,patch_artist=True,boxprops={'facecolor':'#b7e0db'},medianprops={'color':blue,'linewidth':2});save(n,x,y)
def line(n,frame,group,metric,x,y,scale=1):
 draw();s=frame.groupby(group)[metric].agg(['min','mean','max'])*scale
 ax.plot(s.index,s['mean'],'o-',lw=2,color=blue)
 ax.fill_between(s.index,s['min'],s['max'],alpha=.2,color=teal)
 ax.set_xticks(s.index)
 print(n,s.round(5).to_dict('list'))
 save(n,x,y)
B=read('bench');G=pd.DataFrame(B['gas']);R=pd.DataFrame(B['raw'])
if (D/'sepolia.json').exists():
 P=np.array([r['ms'] for r in B['policy'][1:]])
 S=np.array([r['ms'] for r in read('sepolia')])
 print('latency',P,S,np.median(P),np.median(S))
 draw();ax.boxplot([P,S],tick_labels=['Hardhat','Sepolia']);ax.set_yscale('log');save(1,'Мережа','Час до квитанції, мс (логарифмічна шкала)')
draw()
for t,c in zip([128,1024,8192],[teal,blue,orange]):
 d=G[G.bytes==t];ax.scatter(d.n,d.gas,label=str(t)+' Б',color=c)
ax.legend(ncol=3);save(2,'Кількість попередніх рішень','Витрати газу, од.')
print('gas',G.gas.min(),G.gas.max())
L=pd.DataFrame(B['load'])
L['p95']=[np.percentile([r['ms'] for r in u],95) for u in L.responses]
L['queue']=[np.mean([r['wait'] for r in u]) for u in L.responses]
L['service']=[np.mean([r['ms']-r['wait'] for r in u]) for u in L.responses]
print(L.groupby('n')[['queue','service','ok']].mean())
line(3,L,'n','rps','Одночасні запити','Успішні входи за секунду')
line(4,L,'n','p95','Одночасні запити','p95 відповіді, мс')
F=pd.DataFrame(read('flow'))
box(5,[F[k] for k in F.columns[:-1]],['DID','Видача','Вхід 1','Вхід 2','Ротація','Аудит'],'Крок сценарію','Час, мс')
print(F.mean(),F.total.min(),F.total.max())
M=df('models').pivot(index='profile',columns='method',values='eer')[['L1','OC','SVM','MLP']]
ix=np.random.default_rng(34).integers(0,10,(2000,10))
boot=M.values[ix].mean(1)*100
diff=boot[:,0]-boot[:,3]
print('ci',np.percentile(diff,[2.5,97.5]))
draw();mu=M.mean().values*100
low,hi=np.percentile(boot,[2.5,97.5],axis=0)
ax.bar(M.columns,mu,yerr=[mu-low,hi-mu],capsize=6,color=[blue,blue,blue,teal])
save(6,'Методи, 10 профілів','Середній EER, % (95 % ДІ)')
line(7,df('noise'),'sigma','eer','Стандартне відхилення шуму, нормовані одиниці','EER, %',100)
line(8,df('learning'),'users','auc','Кількість осіб для навчання','Валідаційна ROC AUC')
A=R[R['mode']=='chain'];C=R[R['mode']=='db']
box(9,[A.ms,C.ms],['Hardhat','SQLite'],'100 входів на реалізацію','Повний час HTTP, мс')
draw();cols=['sig','vc','model','hash','write','read']
for data,label,c in [(A,'Hardhat',teal),(C,'SQLite',blue)]:
 print(label,data.ms.median(),data.ms.quantile(.95),data[cols].mean().round(5).to_list())
 ax.plot(['Підпис','Права','MLP','Хеш','Запис','Читання'],data[cols].mean(),'o-',color=c,label=label)
ax.set_yscale('log');ax.legend();save(10,'Етап обробки','Середній час, мс (лог. шкала)')
T=np.array([i['ms'] for i in read('outage')])
draw();ax.scatter(range(1,21),T-5000,color=teal);ax.set_xticks([1,5,10,15,20]);save(11,'Номер запиту','Відхилення від 5000 мс, мс')
print('timer',min(T),max(T),'micro',np.percentile(B['micro'],95))
gas=A.gas.median()
cost=[gas*10e-9*3000,(gas*.05e-9+.000002)*3000]
print('cost',gas,cost,np.array(cost)*30000)
draw()
for v,n,c in zip(cost,['Ethereum L1','Умовна L2'],[blue,teal]):
 ax.plot([100,250,500,750,1000],[30*i*v for i in [100,250,500,750,1000]],'o-',color=c,label=n)
ax.legend();ax.set_yscale('log');save(12,'Входи на добу','Долари за 30 днів (лог. шкала)')
draw();ax.bar(['Роль','Версія','Повтор','Пакет','Ознаки','Підпис','SQLite'],[sum(k==key and ok for k,ok in B['checks']) for key in ['Forbidden','Unknown version','Replay contract','Changed packet','Bad vector','Wrong signer','SQLite rewrite detected']],color=teal)
save(13,'Перевірка','Виявлено випадків із 5')
P=df('profiles')
box(14,[100*P[col] for col in ['eer','far','frr']],['EER','FAR','FRR'],'51 профіль, окремі пороги','Помилка, %')
if (D/'logins.json').exists():
 log=pd.DataFrame(read('logins'));print('real',log.ms.median(),log.ms.quantile(.95),log.duplicate.sum())
 draw();ax.hist(log.ms,bins=12,color=teal);save(15,'Час входу через API, мс','Кількість запитів')
