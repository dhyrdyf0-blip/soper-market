import json,urllib.request as u,urllib.error as err,http.cookiejar,uuid
from urllib.parse import urlencode
import getpass, os
url='http://127.0.0.1:'+os.getenv('WEB_PORT','8080')+'/market/api.php'
pw=getpass.getpass('Local owner password: ')
def client(management=False):
 portal={'portal':'management'} if management else {}
 op=u.build_opener(u.HTTPCookieProcessor(http.cookiejar.CookieJar()))
 token=json.load(op.open(url+'?'+urlencode(portal)))['token']
 def call(action='',fail=False,branch=1,**kw):
  nonlocal token
  try:
   res=json.load(op.open(u.Request(url+'?'+urlencode(dict(branch=branch,**portal)),json.dumps(dict(action=action,branch=branch,**kw)).encode() if action else None,{'X-CSRF':token})))
  except err.HTTPError as ex:
   if fail:return
   print(action,ex.read().decode());raise
  assert not fail
  token=res['token']
  return res
 return call
owner=client(management=True)
login=lambda f,email:f('login',email=email+'@qitaf.local',password=pw)
data=login(owner,'owner')
assert client()()['me'] is None
client()('login',email='owner@qitaf.local',password=pw,fail=True)
client(management=True)('register',name='Test',email='wrong@qitaf.local',password=pw,fail=True)
if data['shops']:
 raise SystemExit('Use only with an empty test database')
# Test accounts are synthetic. Never run on a live system.
pw=uuid.uuid4().hex
for shop,name in enumerate(['سوق البلد','بساتين'],1):
 if len(data['shops'])<shop:data=owner('shop',name=name)
for i,(shop,name,zone) in enumerate([(1,'رام الله','وسط رام الله'),(1,'البيرة','البيرة'),(2,'نابلس','وسط نابلس')],1):
 if len(data['branches'])<i:data=owner('branch',shop=shop,name=name,zone=zone,fee=10,rate=3.6)
 data=owner(branch=i)
 for j,(n,img,price,cost,unit) in enumerate([('فراولة بلدية','strawberry',16,10,'كجم'),('أفوكادو','avocado',12,7,'كجم'),('كرواسون بالزبدة','croissant',5,3,'قطعة'),('حليب طازج','glass_of_milk',8,5,'عبوة'),('تفاح أحمر','apple',7,4,'كجم'),('جزر','carrot',5,2,'كجم'),('موز','banana',8,5,'كجم'),('بروكلي','broccoli',9,6,'كجم'),('حليب بالجملة','basket',72,60,'كرتونة')]):
  if len(data['goods'])<=j:data=owner('product',branch=i,name=n,image=img,category='طازج' if unit=='كجم' else 'مواد غذائية',price=price,cost=cost,bulk=price-1,unit=unit,barcode=str(1001+j),stock=40+i,threshold=5)
data=owner()
for role,name in [('driver','سليم'),('manager','هبة'),('stock','علي'),('cashier','سارة')]:
 if not any(x['role']==role for x in data['staff']):data=owner('staff',role=role,email=role+'@qitaf.local',password=pw,name=name)
driver=next(x['id'] for x in data['staff'] if x['role']=='driver')
print('setup ok')
if data['orders']:exit()
guest=client()
def sale(f,kind,basket,total,**kw):
 return f('sale',kind=kind,basket=basket,total=total,rate=360,method='cash',currency='ILS',buyer='نور',address='وسط المدينة',phone='0000000000',request=str(uuid.uuid4()),**kw)
sale(guest,'pickup',{1:500},1,fail=True)
sale(guest,'pickup',{1:100000},160000,fail=True)
sale(guest,'pickup',{3:500},250,fail=True)
assert not guest()['orders']
first=sale(guest,'delivery',{1:500,2:1000},3000)['receipt']['id']
owner('stage',id=first,stage='ready')
owner('stage',id=first,stage='route',driver=driver)
d=client(management=True)
assert login(d,'driver')['orders'][0]['id']==first
d('finance',fail=True,kind='expense',amount=100,details='test')
d('stage',id=first,stage='done')
cash=client(management=True)
login(cash,'cashier')
assert cash(branch=2)['branch']==1
sale(cash,'pos',{1:500},800,fail=True)
cash('open',amount=100)
sale(cash,'pos',{3:5000,1:500},2800)
assert cash('close',amount=128)['shifts'][0]['expected']==12800
assert owner()['goods'][0]['stock']==40000 and owner(branch=2)['goods'][0]['stock']==42000
user=client()
assert user('register',name='نور',email='client@qitaf.local',password=pw)['me']['role']=='customer'
client(management=True)('login',email='client@qitaf.local',password=pw,fail=True)
second=sale(user,'pickup',{4:2000},1600)['receipt']['id']
assert len(user()['orders'])==1
for step in ['ready','done','returned']:owner('stage',id=second,stage=step)
owner('stage',id=second,stage='returned',fail=True)
assert owner()['goods'][3]['stock']==41000
sale(guest,'delivery',{5:2000,4:1000},3200)
owner('supplier',name='مزارع الوادي',phone='0000000000')
owner('finance',kind='expense',amount=4,details='تغليف')
owner('finance',kind='debt',amount=85,details='مزارع الوادي')
owner('move',id=6,kind='damage',qty=.5,details='تالف')
import base64,os
from datetime import date
owner('merchant',email='merchant@qitaf.local',password=pw,name='أحمد',shop=1)
shop=client(management=True)
data=login(shop,'merchant')
assert len(data['branches'])==2 and len(data['shops'])==1
shop('finance',branch=3,kind='expense',amount=1,details='test',fail=True)
shop('plan',commission=50,monthly=500,fail=True)
shop('branch',shop=2,name='test',zone='test',fee=10,rate=3,fail=True)
print('merchant isolation ok')
s=owner('plan',commission=5,monthly=99)
assert s['billing'][0]['monthly']==9900
shop('shipping',latitude=31.9,longitude=35.2,km=0,tax=10)
data=shop('purchase',supplier=1,product=1,qty=5,cost=9,paid=10,tax=3,ref='INV-'+uuid.uuid4().hex[:5],expiry='2099-02-01')
bill=data['bills'][0]
shop('paybill',id=bill['id'],amount=36,fail=True)
shop('paybill',id=bill['id'],amount=5)
shop('offer',id=1,english='Strawberries',discount=10)
guest=client()
proof=base64.b64encode(open('public/market/icon192.png','rb').read()).decode()
def buy(proof,fail=False):
 return guest('sale',basket={1:2000},total=2880,rate=360,method='transfer',currency='ILS',kind='pickup',phone='000000000',buyer='أمل',request=str(uuid.uuid4()),proof=proof,fail=fail)
buy('bm90YW5pbWFnZQ==',True)
r=buy(proof)['receipt']['id']
assert guest()['orders'][0]['id']==r and not client()()['orders']
shop('stage',id=r,stage='ready',fail=True)
assert shop('proof',id=r)['image'].endswith(proof)
guest('proof',id=r,fail=True)
shop('approve',id=r,verdict='approved')
shop('stage',id=r,stage='ready')
s=shop('stage',id=r,stage='done')
assert s['orders'][0]['cost']==1680
s=shop('partial',id=r,product=1,qty=.5)
assert s['orders'][0]['refund']==720
assert s['lots'][0]['qty']==3500
shop('partial',id=r,product=1,qty=2,fail=True)
print('partial, approval, FEFO, billing ok')
if s['billing'][0]['paid']==0:owner('settle',period=date.today().isoformat()[:7],amount=50)

print('all passed')
