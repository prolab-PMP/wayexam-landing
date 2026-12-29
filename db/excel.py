import json,sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from build import R,SUB,C
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.utils import get_column_letter as L
OLD=['산업안전관리론','산업심리 및 교육','인간공학 및 시스템안전공학','건설시공학','건설재료학','건설안전기술']; NEW=['산업재해 예방 및 안전보건교육','인간공학 및 위험성 평가·관리','건설재료','건설시공','건설공사 안전관리']
F='Arial'; H=PatternFill('solid',fgColor='23483A'); wb=Workbook()
def head(ws,r,cols,w):
    for i,(c,x) in enumerate(zip(cols,w),1):
        a=ws.cell(r,i,c); a.font=Font(name=F,bold=True,color='FFFFFF'); a.fill=H; a.alignment=Alignment(horizontal='center',vertical='center',wrap_text=True); ws.column_dimensions[L(i)].width=x
rounds=list(R)[::-1]
ws=wb.active; ws.title='안내'
for i,t in enumerate(['건설안전기사 필기 20회차 출제 주제 DB','대상: 2016년 1회 ~ 2022년 2회(CBT 전환 전) 20회차, 회차당 120문항, 모두 2,400문항','출처: 공개된 기출문제(cbtbank.kr)를 읽고 문항마다 주제어 하나를 붙였습니다. 문제 원문은 담지 않았습니다.','주제어는 AI가 읽고 붙인 것이라 일부 문항은 분류가 다를 수 있습니다. 문항DB 시트에서 주제어를 고치면 통계가 다시 계산됩니다.','과목은 개편 전 6과목을 현행 5과목에 맞춰 옮겼습니다. (안전관리론 + 산업심리 및 교육 → 산업재해 예방 및 안전보건교육)','시트: 주제통계(주제별 출제 수와 회차별 분포), 문항DB(2,400행), 게임문항(지금 게임에 들어간 새 문항 204개, 기출 원문 아님)'],1):
    a=ws.cell(i,1,t); a.font=Font(name=F,size=16 if i==1 else 11,bold=i==1); a.alignment=Alignment(wrap_text=True,vertical='center')
ws.column_dimensions['A'].width=110
db=wb.create_sheet('문항DB'); head(db,1,['회차','번호','개편 전 과목','현행 과목','주제어'],[10,8,28,32,26]); n=2
for r in rounds:
    for i,t in enumerate(R[r]):
        for c,v in enumerate([r,i+1,OLD[i//20],NEW[SUB[i]],t],1): db.cell(n,c,v).font=Font(name=F,size=10)
        n+=1
db.freeze_panes='A2'; db.auto_filter.ref=f'A1:E{n-1}'
Q=json.load(open('/tmp/q.json')); gq=wb.create_sheet('게임문항'); head(gq,1,['현행 과목','주제어','문제','정답','해설'],[30,22,60,34,80])
for k,row in enumerate(Q,2):
    for c,v in enumerate(row,1): a=gq.cell(k,c,v); a.font=Font(name=F,size=10); a.alignment=Alignment(wrap_text=True,vertical='top')
gq.freeze_panes='A2'; gq.auto_filter.ref=f'A1:E{len(Q)+1}'
st=wb.create_sheet('주제통계',1); head(st,1,['현행 과목','주제어','출제 문항 수','나온 회차 수','과목 내 비중','게임 문항 수']+rounds,[32,24,10,10,10,10]+[8]*20); st.row_dimensions[1].height=32; k=2; e=n-1
for s in range(5):
    m=len(C[s]); a0,a1=k,k+m-1
    for t,_ in C[s].most_common():
        v=[NEW[s],t,f'=SUM(G{k}:Z{k})',f'=COUNTIF(G{k}:Z{k},">0")',f'=C{k}/SUM(C${a0}:C${a1})',f"=COUNTIFS('게임문항'!$A$2:$A${len(Q)+1},$A{k},'게임문항'!$B$2:$B${len(Q)+1},$B{k})"]+[f"=COUNTIFS('문항DB'!$A$2:$A${e},{L(7+i)}$1,'문항DB'!$D$2:$D${e},$A{k},'문항DB'!$E$2:$E${e},$B{k})" for i in range(20)]
        for c,x in enumerate(v,1):
            a=st.cell(k,c,x); a.font=Font(name=F,size=10,bold=c==3)
            if c==5: a.number_format='0.0%'
            elif c>6: a.number_format='0;-0;-'; a.alignment=Alignment(horizontal='center')
        k+=1
st.cell(k,1,'합계').font=Font(name=F,bold=True)
for c in [3,6]+list(range(7,27)): a=st.cell(k,c,f'=SUM({L(c)}2:{L(c)}{k-1})'); a.font=Font(name=F,bold=True); a.alignment=Alignment(horizontal='center')
for c in range(1,27): st.cell(k,c).border=Border(top=Side(style='thin'))
st.freeze_panes='C2'; st.auto_filter.ref=f'A1:Z{k-1}'
wb.save(sys.argv[1])
