"""FixAgain business rules and persistence. Times are Unix seconds."""
import base64
import hashlib
import json
import re
import secrets
import sqlite3
import time
from pathlib import Path
from ml.matcher import Matcher, match, key

BASE = Path(__file__).resolve().parent
CONFIG = json.loads((BASE / 'web/data.json').read_text('utf-8'))
MODEL = Matcher()
LABELS = list(dict(MODEL.samples)) + ['Unclassified']

def clock():
    return int(time.time())

def password_hash(value, salt=None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac('sha256', value.encode(), bytes.fromhex(salt), 600000)
    return salt + '.' + digest.hex()

def connect(path):
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    return db

def initialize(db, admin_password=None):
    db.executescript((BASE / 'schema.sql').read_text('utf-8'))
    if db.execute("SELECT id FROM users LIMIT 1").fetchone():
        return
    if admin_password:
        if len(admin_password)<10:
            raise ValueError('Use 10 or more characters for the admin password.')
        db.execute('INSERT INTO users VALUES (4,?,?,?,?)',
                   ('Facilities','admin@campus.local',password_hash(admin_password),'admin'))
        db.commit()
        return
    for n,name in enumerate(['Aman Singh','Riya Sharma','Kabir Das','Facilities'],1):
        db.execute('INSERT INTO users VALUES (?,?,?,NULL,?)',
                   (n,name,'demo%d@campus.local'%n,'admin' if n==4 else 'student'))
    for i,r in enumerate(CONFIG['seed'],1001):
        start=clock()-r['age']*3600
        label,score=MODEL.predict(r['description'])
        stages=['Open','In progress','Awaiting review','Verified'].index(r['status'])
        db.execute('INSERT INTO reports VALUES (?,?,?,?,?,?,?,?,?,NULL,?,?,?,?)',
                   (i,r['owner'],r['title'],r['description'],r['block'],r['room'],r['asset'],
                    label,score,r['status'],start,start+stages*7200,r['prior']))
        for step in range(stages+1):
            log(db,i,r['owner'] if step in (0,3) else 4,start+step*7200,
                ['Reported','Work started','Repair submitted','Verified'][step],
                (r['fix'] or '') if step==2 else '')
    db.commit()

def log(db,i,actor,at,action,note=''):
    db.execute('INSERT INTO history(report,actor,at,action,note) VALUES(?,?,?,?,?)',
               (i,actor,at,action,note))

def check(test,message):
    if not test:
        raise ValueError(message)

def clean(d,k,low=1,high=80):
    v=d.get(k,'')
    check(isinstance(v,str) and low<=len(v.strip())<=high,'Check field length for '+k+'.')
    return v.strip()

def auth(db,op,d,demo):
    if op=='demo':
        check(demo and d.get('id') in (1,2,3,4),'Demo unavailable.')
        return d['id']
    email=clean(d,'email',5,120).lower()
    pwd=d.get('password')
    check(isinstance(pwd,str) and 8<=len(pwd)<=128,'Use an 8–128 character password.')
    check(re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email),'Enter a valid email.')
    if op=='signup':
        try:
            return db.execute('INSERT INTO users(name,email,password,role) VALUES (?,?,?,?)',
                (clean(d,'name',2,60),email,password_hash(pwd),'student')).lastrowid
        except sqlite3.IntegrityError:
            raise ValueError('Email already registered. Sign in instead.')
    row=db.execute('SELECT * FROM users WHERE email=?',(email,)).fetchone()
    check(row and row['password'] and secrets.compare_digest(row['password'],
          password_hash(pwd,row['password'].split('.')[0])),'Check email and password.')
    return row['id']

def get_user(db,uid):
    row=db.execute('SELECT id,name,role FROM users WHERE id=?',(uid,)).fetchone()
    return dict(row) if row else None

def state(db,user,demo):
    res=dict(user=user,demo=demo,rows=[],stats=[])
    if not user:
        return res
    uid=user['id']
    for item in db.execute("""SELECT r.id,r.owner,r.title,r.description,r.block,r.room,r.asset,
      r.label,r.score,photo IS NOT NULL AS photo,r.status,r.created,r.updated,r.prior,
      (SELECT count(*) FROM follows WHERE report=r.id) AS supporters,
      EXISTS(SELECT 1 FROM follows WHERE report=r.id AND user=?) AS following
      FROM reports r ORDER BY r.id DESC""",(uid,)):
        r=dict(item)
        res['stats'].append({k:r[k] for k in ['block','asset','status','created','updated','prior']})
        if user['role']=='admin' or uid==r['owner'] or r['following']:
            r['events']=[dict(x) for x in db.execute('SELECT action,at,note FROM history WHERE report=? ORDER BY id',(r['id'],))]
            if uid!=r['owner'] and user['role']!='admin':
                r.update(photo=False,description='You joined this issue. Only the original reporter can verify the repair.')
            res['rows'].append(r)
    return res

def classify(db,d,uid):
    x={k:clean(d,k,1,60) for k in ('block','room','asset')}
    x['description']=clean(d,'description',4,800)
    check(x['block'] in CONFIG['blocks'] and x['asset'] in CONFIG['assets'] and key(x['room']),
          'Choose a location, room number and equipment.')
    predicted,score=MODEL.predict(x['description'])
    label=d.get('category') or predicted
    check(label in LABELS,'Unknown category.')
    query='SELECT id,owner,block,room,asset,label,status,updated FROM reports WHERE block=? AND asset=? AND label=?'
    current,prior=match(db.execute(query,(x['block'],x['asset'],label)),x,label,clock())
    def summary(r):
        if not r:
            return None
        return dict(id=r['id'],status=r['status'],updated=r['updated'],owned=r['owner']==uid)
    return x,dict(label=label,predicted=predicted,score=score,current=summary(current),prior=summary(prior))

def process(db,user,op,d):
    uid=user['id']
    admin=user['role']=='admin'
    now=clock()
    if op in ('scan','create','join'):
        check(not admin,'Use a student account to report an issue.')
        x,s=classify(db,d,uid)
        if op=='scan':
            return s
        if op=='join':
            check(s['current'] and s['current']['id']==d.get('id'),'Match changed. Check again.')
            if not s['current']['owned']:
                db.execute('INSERT OR IGNORE INTO follows VALUES(?,?)',(d['id'],uid))
            return dict(id=d['id'])
        if s['current']:
            check(d.get('separate')==s['current']['id'],'A possible duplicate exists. Check for matches first.')
        photo=d.get('photo') or None
        if photo:
            check(isinstance(photo,str) and len(photo)<600000 and photo.startswith('data:image/jpeg;base64,'),'Choose a JPEG under 440 KB.')
            raw=base64.b64decode(photo.split(',')[1],validate=True)
            check(raw.startswith(b'\xff\xd8\xff') and raw.endswith(b'\xff\xd9'),'Invalid JPEG.')
        i=db.execute("""INSERT INTO reports(owner,title,description,block,room,asset,label,score,photo,status,created,updated,prior)
             VALUES(?,?,?,?,?,?,?,?,?,'Open',?,?,?)""",
             (uid,clean(d,'title',3,80),x['description'],x['block'],x['room'],x['asset'],s['label'],
              s['score'] if s['predicted']==s['label'] else -1,photo,now,now,
              s['prior']['id'] if s['prior'] else None)).lastrowid
        log(db,i,uid,now,'Reported')
        return dict(id=i)
    i=d.get('id')
    check(type(i)==int,'Invalid report.')
    row=db.execute('SELECT * FROM reports WHERE id=?',(i,)).fetchone()
    check(row and (admin or row['owner']==uid),'Only staff or the original reporter can do that.')
    if op=='photo':
        return dict(photo=row['photo'])
    rules={'start':(True,'Open','In progress','Work started'),
           'repair':(True,'In progress','Awaiting review','Repair submitted'),
           'verify':(False,'Awaiting review','Verified','Verified'),
           'reopen':(False,'Awaiting review','Open','Reopened')}
    check(op in rules,'Unknown action.')
    staff,old,new,title=rules[op]
    check(admin==staff and row['status']==old,'Action unavailable. Refresh the page.')
    note=clean(d,'note',3,500) if op in ('repair','reopen') else ''
    db.execute('UPDATE reports SET status=?,updated=? WHERE id=?',(new,now,i))
    log(db,i,uid,now,title,note)
    return dict(id=i)
