# rounds.txt(20회차 × 120문항의 주제어) → js/db.js(주제 통계)
import collections,json,os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
R={};k=None
for l in open('rounds.txt',encoding='utf8'):
    l=l.strip()
    if l.startswith('#'): k=l[1:]; R[k]=[]
    elif l: R[k]+=l.split()
SUB=[0]*40+[1]*20+[3]*20+[2]*20+[4]*20   # 개편 전 6과목 → 현행 5과목
C=[collections.Counter() for _ in range(5)]; D=[collections.defaultdict(set) for _ in range(5)]
for r,v in R.items():
    assert len(v)==120,(r,len(v))
    for i,t in enumerate(v): C[SUB[i]][t]+=1; D[SUB[i]][t].add(r)
if __name__=='__main__':
    o=[{t:[n,len(D[s][t])] for t,n in C[s].most_common()} for s in range(5)]
    open('../js/db.js','w',encoding='utf8').write('// 건설안전기사 필기 20회차(2016년 1회~2022년 2회) 2,400문항의 주제 통계. db/build.py가 만든다\n// FREQ[과목][주제] = [출제 문항 수, 나온 회차 수]\nexport const ROUNDS = 20, TOTAL = 2400;\nexport const FREQ = '+json.dumps(o,ensure_ascii=False,separators=(',',':'))+';\n')
