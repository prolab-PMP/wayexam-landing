import sys; from person import make
kid=dict(spine=.62,neck=.62,sh=.66,arm=.66,hand=.74,hipw=.76,leg=.64); fem=dict(sh=.76,leg=.955); old=dict(spine=.80,sh=.80,leg=.86,arm=.86)
C={
 'haru':dict(seed=5,hair=dict(k='messy'),top='hood',hem=-.035,loose=1.08,sleeve=.66,pants=.50,wide=1.18,sock=.74,bag=1.0,phones=1,boot=1.0),
 'narae':dict(seed=9,hair=dict(k='pony',bang='side'),top='shirt',hem=-.01,sleeve=.40,stripe=1,rib=0,pants=.36,wide=1.55,fat=.96,sock=.86,bag=.92,hat='cap',boot=1.3,prop=fem),
 'gaon':dict(seed=12,hair=dict(k='short'),glass=1,top='coat',hem=-.12,loose=1.06,sleeve=.93,rib=0,zip=1,pants=.92,wide=.95,bag=.96,roll=0,boot=.6,toe=0,prop=dict(leg=1.0,sh=.90,arm=.94)),
 'sol':dict(seed=21,hair=dict(k='bob'),top='hood',hem=.0,loose=1.12,sleeve=.80,pants=.86,wide=1.35,bag=.86,roll=0,boot=.8,prop=fem),
 'mina':dict(seed=23,hair=dict(k='wave',bang='side'),top='shirt',hem=.01,sleeve=.36,rib=0,skirt=.52,wide=.95,sock=.93,boot=.2,toe=0,prop=fem),
 'jun':dict(seed=24,hair=dict(k='curly'),top='tee',hem=-.03,loose=1.08,sleeve=.40,rib=0,stripe=1,pants=.88,wide=1.12,boot=.5),
 'hana':dict(seed=25,hair=dict(k='long',bang='full'),top='tee',hem=-.02,sleeve=.9,skirt=.46,wide=.8,sock=.72,hat='straw',boot=.9,prop=fem),
 'teach':dict(seed=26,hair=dict(k='bob',bang='side'),glass=1,top='coat',hem=-.07,sleeve=.93,rib=0,zip=1,pants=.94,wide=.92,boot=.1,toe=0,prop=fem),
 'gran':dict(seed=27,hair=dict(k='bun',bang='side'),top='shirt',hem=-.03,fat=1.10,sleeve=.86,rib=1,skirt=.62,wide=.75,sock=.80,boot=.1,toe=0,prop=old,head=.98),
 'gramp':dict(seed=28,hair=dict(k='short'),hat='straw',top='shirt',hem=-.02,fat=1.10,sleeve=.42,rib=0,pants=.93,wide=1.08,boot=.2,toe=0,prop=old,head=.98),
 'kidb':dict(seed=29,hair=dict(k='messy'),hat='cap',top='tee',hem=-.02,sleeve=.42,rib=0,pants=.42,wide=1.05,fat=.80,loose=.82,sock=.80,bag=.74,roll=0,boot=.7,prop=kid,head=.92),
 'kidg':dict(seed=30,hair=dict(k='pony',bang='full'),top='tee',hem=.0,sleeve=.40,rib=0,skirt=.27,wide=.62,fat=.76,loose=.80,sock=.80,boot=.7,prop=kid,head=.92),
 'worker':dict(seed=31,hair=dict(k='short'),hat='helmet',top='shirt',hem=-.05,sleeve=.93,vest=1,rib=0,loose=1.08,pants=.90,wide=1.10,boot=1.4,toe=0,prop=dict(sh=.90,leg=.97)),
 'worker2':dict(seed=32,hair=dict(k='pony',bang='side'),hat='helmet',top='shirt',hem=-.05,sleeve=.93,vest=1,rib=0,loose=1.04,pants=.90,wide=1.06,boot=1.4,toe=0,prop=fem),
}
HERO=['haru','narae','gaon','sol','worker','worker2']
if __name__=='__main__':
    for k in (sys.argv[1:] or C): make(dict(C[k]),f'out/{k}.glb',.52 if k in HERO else .27)
    if not sys.argv[1:]:
        for k in HERO: d=dict(C[k]); d['bag']=None if k in('narae','gaon') else d.get('bag'); make(d,f'out/{k}_l.glb',.26)
