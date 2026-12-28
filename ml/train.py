"""Run from repository root. Scores increase with impersonation risk."""
import os
for name in ['OPENBLAS_NUM_THREADS','OMP_NUM_THREADS','MKL_NUM_THREADS']: os.environ[name]='1'
from pathlib import Path
from urllib.request import urlopen
import hashlib,json,time,pickle
import pandas as pd,numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from sklearn.svm import OneClassSVM,LinearSVC
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import roc_curve,precision_recall_curve,roc_auc_score,average_precision_score,f1_score,confusion_matrix
from sklearn.inspection import permutation_importance
from sklearn.metrics import ConfusionMatrixDisplay
seed=34
rng=np.random.default_rng(seed)
dest=Path('docs/lr3');dest.mkdir(exist_ok=True,parents=True)
file=Path('data/CMU.csv');file.parent.mkdir(exist_ok=True)
if not file.exists():
    file.write_bytes(urlopen('https://www.cs.cmu.edu/~keystroke/DSL-StrongPasswordData.csv',timeout=90).read())
assert hashlib.sha256(file.read_bytes()).hexdigest()=='b11d23538b1865fa6ecf4e8b78567caa312e9c1027604bb022fcc6ad7eaa7a33'
df=pd.read_csv(file).drop_duplicates(['subject','sessionIndex','rep']).sort_values(['subject','sessionIndex','rep'])
cols=list(df.columns[3:])
assert df.shape==(20400,34) and np.isfinite(df[cols]).all().all()
ids=rng.permutation(df.subject.unique())
def pairs(users,start):
    X=[];y=[];groups=[];sessions=[]
    for i,u in enumerate(users):
        ref=df[(df.subject==u)&(df.sessionIndex<=2)][cols].to_numpy()
        med=np.median(ref,0)
        scale=np.maximum(np.median(abs(ref-med),0)*1.4826,.008)
        for fraud,v in enumerate([u,users[(i+1)%len(users)]]):
            q=df[(df.subject==v)&df.sessionIndex.isin([start,start+1])]
            X.extend(np.minimum(abs(q[cols].to_numpy()-med)/scale,8))
            y.extend([fraud]*len(q));groups.extend([i]*len(q));sessions.extend(q.sessionIndex)
    return tuple(map(np.array,(X,y,groups,sessions)))
x,y,*_=pairs(ids[:31],3)
v,z,*_=pairs(ids[31:41],5)
def model(n,p):
    if n=='MLP':return MLPClassifier(hidden_layer_sizes=(p,),random_state=seed,max_iter=350,alpha=.05)
    if n=='SVM':return LinearSVC(C=p,random_state=seed,dual=False)
    if n=='OC':return OneClassSVM(nu=.1,gamma=p)
def score(n,m,a):
    if n=='L1':return a.sum(1)
    if n=='MLP':return m.predict_proba(a)[:,1]
    return m.decision_function(a)*(-1 if n=='OC' else 1)
def rates(b,s):
    f,t,h=roc_curve(b,s,drop_intermediate=False);j=np.flatnonzero(f>=1-t)[0]
    d=f+t-1;w=-d[j-1]/(d[j]-d[j-1])
    return f[j-1]+w*(f[j]-f[j-1]),float(h[j])
grid=[];best={}
for n,params in dict(L1=[0],OC=[.001,.01,.05],SVM=[.001,.01,.1],MLP=[4,12,24]).items():
    for p in params:
        m=model(n,p);t=time.perf_counter()
        if n=='OC':m.fit(x[y==0])
        elif m:m.fit(x,y)
        sec=time.perf_counter()-t
        s=score(n,m,v);eer,h=rates(z,s)
        if n=='MLP':h=float(np.clip(round(h,2),.01,.99))
        grid.append([n,p,round(eer,5),round(roc_auc_score(z,s),5),round(h,5)])
        if n not in best or eer<best[n][0]:best[n]=(eer,p,m,h,sec)
_,width,net,threshold,_=best['MLP']
artifact={'names':cols,'weights':[w.tolist() for w in net.coefs_],'bias':[w.tolist() for w in net.intercepts_],'limit':round(threshold*100),'seed':seed,'clip':8}
path=Path('ml/network.json')
path.write_bytes(json.dumps(artifact,separators=(',',':')).encode())
digest=hashlib.sha256(path.read_bytes()).hexdigest()
a,b,g,sess=pairs(ids[41:],7)
stats={};pred={};colors=['#8b6479','#d68a28','#35669b','#00796b']
def fig():
    return plt.subplots(figsize=(8,3.9),layout='constrained')
def save(i,xlabel='',ylabel=''):
    ax.set(xlabel=xlabel,ylabel=ylabel);ax.spines[['top','right']].set_visible(False)
    fig1.savefig(dest/f'{i}.png',dpi=155);plt.close(fig1)
fig1,ax=fig()
sizes=[400,1000,2400,4000,len(x)];curve=[]
for size in sizes:
    m=model('MLP',width).fit(x[:size],y[:size]) if size<len(x) else net
    curve.append([roc_auc_score(Y,score('MLP',m,X)) for X,Y in [(x[:size],y[:size]),(v,z)]])
for i,label in enumerate(['Навчання','Валідація']):ax.plot(sizes,np.array(curve)[:,i],'o-',label=label,color=colors[i+2])
ax.legend();save(1,'Кількість пар','ROC AUC')
for n,(_,p,m,h,sec) in best.items():
    out=score(n,m,a);pred[n]=out
    t=time.perf_counter()
    for row in a[:500]:score(n,m,row[None,:])
    micros=(time.perf_counter()-t)*2000
    dec=out>=h;tn,fp,fn,tp=confusion_matrix(b,dec).ravel()
    # Resample source users: genuine and foreign attempts by the same typist move together.
    src=(g+b)%10
    boot=np.random.default_rng(seed).integers(0,10,(400,10))
    counts=np.array([[((src==i)&(b==c)&(dec!=b)).sum() for c in (0,1)] for i in range(10)])
    ci=np.quantile(counts[boot].sum((1,2))/len(b),[.025,.975])
    stats[n]=[roc_auc_score(b,out),average_precision_score(b,out),f1_score(b,dec),rates(b,out)[0],fn/(fn+tp),fp/(fp+tn),sec,micros,len(pickle.dumps((m,h))),*ci]
    stats[n]=[round(float(k),6) for k in stats[n]]
r=pred['MLP'];bad=r>=threshold;err=bad!=b
fig1,ax=fig();ConfusionMatrixDisplay.from_predictions(b,bad,display_labels=['Власник','Сторонній'],cmap='Blues',colorbar=False,ax=ax)
save(2,'Рішення','Фактичний клас')
for i in [3,4]:
    fig1,ax=fig()
    for (n,o),c in zip(pred.items(),colors):
        if i==3:xx,yy,_=roc_curve(b,o)
        else:yy,xx,_=precision_recall_curve(b,o)
        ax.plot(xx,yy,label=n,color=c)
    ax.legend();save(i,*(['FPR','TPR'] if i==3 else ['Повнота','Точність позитивних рішень']))
imp=permutation_importance(net,a,b,scoring='roc_auc',random_state=seed,n_repeats=5).importances_mean
ix=imp.argsort()[-8:]
fig1,ax=fig();ax.barh(np.array(cols)[ix],imp[ix],color=colors[-1]);save(5,'Зменшення ROC AUC')
fig1,ax=fig()
for i,(n,q) in enumerate(stats.items()):
    val=(q[4]+q[5])/2
    ax.bar(n,100*val,color=colors[i]);ax.errorbar(i,val*100,yerr=[[100*(val-q[-2])],[100*(q[-1]-val)]],capsize=5,color='black')
save(6,'Метод','Помилки, % (95 % ДІ)')
fig1,ax=fig();rows=np.array([u[1:3] for u in grid if u[0]=='MLP'])
ax.plot(rows[:,0],100*rows[:,1],'o-',color=colors[-1]);ax.set_xticks(rows[:,0]);save(7,'Нейрони прихованого шару','Валідаційний EER, %')
fig1,ax=fig();errors=[]
for j in [0,1]:
    vals=[err[(b==j)&(sess==k)].mean()*100 for k in [7,8]];errors.append(vals)
    ax.bar(np.arange(2)+j*.35,vals,.35,label=['Хибна тривога','Пропуск'][j],color=colors[j+2])
ax.set_xticks([.175,1.175],['Сесія 7','Сесія 8']);ax.legend();save(8,'','Помилки класу, %')
fig1,ax=fig();means=a.mean(1)
groups=[means[(b==j)&(err==e)] for j in [0,1] for e in [False,True]]
ax.boxplot(groups,tick_labels=['Свій / вірно','Свій / помилка','Чужий / вірно','Чужий / помилка'],showfliers=False)
save(9,'','Середнє відхилення')
report=dict(grid=grid,stats=stats,sha=digest,limit=artifact['limit'],width=width,cm=confusion_matrix(b,bad).tolist(),features=np.array(cols)[ix].tolist(),curve=curve,errors=errors,medians=[float(np.median(k)) for k in groups])
(dest/'metrics.json').write_text(json.dumps(report,indent=2))
print(report)
