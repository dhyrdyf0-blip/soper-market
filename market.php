<?php
ini_set('display_errors','0');
require __DIR__.'/commerce/services.php';
require __DIR__.'/commerce/products.php';
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
date_default_timezone_set('Asia/Hebron');
header('Content-Type: application/json');
header('Cache-Control: no-store');
$managementPortal=($_GET['portal']??null)==='management';
session_name($managementPortal?'QITAF_MANAGEMENT':'QITAF_MARKET');
session_start(['cookie_httponly'=>true,'cookie_samesite'=>'Lax','cookie_secure'=>isset($_SERVER['HTTPS']),'use_strict_mode'=>true]);
$_SESSION['token']??=bin2hex(random_bytes(24));
function guard($ok,$msg='تحقق من البيانات المدخلة'){
 if(!$ok)throw new DomainException($msg);
}
function q($sql,...$v){
 global $db;
 $s=$db->prepare($sql);$s->execute($v);return $s;
}
function txt($k,$limit=90){
 global $in;
 $v=$in[$k]??null;
 guard(is_string($v)&&trim($v)!==''&&preg_match('/^.{1,'.$limit.'}$/usD',$v));
 return trim($v);
}
function num($k,$min=0,$scale=100,$max=100000000){
 global $in;
 $n=$in[$k]??null;
 guard(is_numeric($n)&&is_finite((float)$n));
 $v=$n*$scale;
 guard($v>=$min&&$v<=$max&&abs(round($v)-$v)<0.00001);
 return (int)round($v);
}
function choice($k,$options){
 $s=txt($k);guard(in_array($s,$options,true));return $s;
}
function allow(...$roles){
 global $role;
 guard($role==='owner'||($role==='merchant'&&in_array('manager',$roles,true))||in_array($role,$roles,true),'لا تملك الصلاحية');
}
function staffRole(string $role): bool {
 return in_array($role,['owner','merchant','manager','cashier','stock','driver'],true);
}
function member(){
 global $managementPortal;
 $member=q('SELECT id,name,role,branch,shop FROM members WHERE id=?',$_SESSION['member']??0)->fetch();
 if(!$member)return null;
 // Keep pre-existing sessions or role changes from crossing the portal boundary.
 return ($managementPortal ? staffRole($member['role']) : $member['role']==='customer') ? $member : null;
}
function entry($kind,$amount,$label,$receipt=null,$cost=0){
 global $b,$uid;
 q('INSERT INTO journal(branch,kind,amount,details,worker,receipt,cost) VALUES(?,?,?,?,?,?,?)',$b,$kind,$amount,$label,$uid,$receipt,$cost);
}
function refill($r){
 global $b;
 foreach(json_decode($r['line_items'],true) as $l)
  q('UPDATE goods SET stock=stock+? WHERE id=? AND branch=?',$l['qty'],$l['id'],$b);
}
try{
require __DIR__.'/commerce/database.php';
$db=marketDatabase();
 $db->exec("SET time_zone='".date('P')."'");
 $post=$_SERVER['REQUEST_METHOD']==='POST';
 if (!$post && isset($_GET['productImage'])) {
  $id=filter_var($_GET['productImage'],FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
  $pic=$id?q('SELECT mime,bytes FROM product_images WHERE product=?',$id)->fetch():null;
  if (!$pic) {http_response_code(404);exit;}
  header('Content-Type: '.$pic['mime']);
  echo $pic['bytes']; exit;
 }
 $in=$post?json_decode(file_get_contents('php://input'),true):$_GET;
 $action=$post?txt('action'):'view';
 if($post)guard(hash_equals($_SESSION['token'],$_SERVER['HTTP_X_CSRF']??''),'حدّث الصفحة');
 $me=member();$uid=$me['id']??null;$role=$me['role']??'guest';
 if($managementPortal){
  guard($action!=='register','حسابات الفريق تُنشأ من لوحة الإدارة.');
  guard($me||in_array($action,['view','login','logout'],true),'سجّل الدخول بحساب الفريق.');
  if(!$me&&$action==='view'){
   echo json_encode(['token'=>$_SESSION['token'],'me'=>null]);
   exit;
  }
 }
 $b=(int)($me['branch']??$in['branch']??0);
 if($action==='login'||$action==='register'||$action==='quote'||$action==='sale'){
  $key=hash('sha256',$action.'|'.$_SERVER['REMOTE_ADDR']);
  q('INSERT INTO attempts VALUES(?,UNIX_TIMESTAMP(),1) ON DUPLICATE KEY UPDATE n=IF(started<UNIX_TIMESTAMP()-60,1,n+1),started=IF(started<UNIX_TIMESTAMP()-60,UNIX_TIMESTAMP(),started)',$key);
  guard(q('SELECT n FROM attempts WHERE k=?',$key)->fetchColumn()<=($action==='login'?15:60),'انتظر دقيقة ثم أعد المحاولة');
 }
 $db->beginTransaction();
 $branch=q('SELECT * FROM branches WHERE id=?'.($post?' FOR UPDATE':''),$b)->fetch();
 if($role==='merchant'&&!in_array($action,['view','logout','branch','login','register']))guard($branch&&$branch['shop']===$me['shop'],'الفرع خارج صلاحياتك');
 $free=['view','logout','login','register','shop','branch'];
 if(!in_array($action,$free,true))guard($branch,'اختر فرعًا');
 $extra=[];
 switch($action){
 case 'view':break;
 case 'login':case 'register':case 'staff':
  $email=txt('email',160);$pw=txt('password',72);
  guard(filter_var($email,FILTER_VALIDATE_EMAIL)&&strlen($pw)>=8&&strlen($pw)<=72);
  if($action==='login'){
   $row=q('SELECT id,hash,role FROM members WHERE email=?',$email)->fetch();
   guard($row&&password_verify($pw,$row['hash'])
    &&($managementPortal?staffRole($row['role']):$row['role']==='customer'),'بيانات الدخول غير صحيحة');$id=$row['id'];
  }else{
   $newRole='customer';
   if($action==='staff'){
    allow('merchant');$newRole=choice('role',['manager','cashier','stock','driver']);
   }
   q('INSERT INTO members(name,email,hash,role,branch) VALUES(?,?,?,?,?)',txt('name'),$email,password_hash($pw,PASSWORD_DEFAULT),$newRole,$action==='staff'?$b:null);
   $id=$db->lastInsertId();
  }
  if($action!=='staff'){session_regenerate_id(true);$_SESSION['member']=$id;$_SESSION['token']=bin2hex(random_bytes(24));}
  break;
 case 'logout':session_regenerate_id(true);$_SESSION=['token'=>bin2hex(random_bytes(24))];break;
 case 'shop':allow();q('INSERT INTO shops(name) VALUES(?)',txt('name'));break;
 case 'branch':allow('merchant');guard($role==='owner'||num('shop',1,1)===$me['shop']);
  q('INSERT INTO branches(shop,name,zone,fee,rate) VALUES(?,?,?,?,?)',num('shop',1,1),txt('name'),txt('zone'),num('fee'),num('rate',1));
  $b=(int)$db->lastInsertId();break;
 case 'settings':allow('manager');
  q('UPDATE branches SET zone=?,fee=?,rate=? WHERE id=?',txt('zone'),num('fee'),num('rate',1),$b);break;
 case 'product':case 'productEdit':
  allow('manager','stock');saveProduct($action==='productEdit');break;
 case 'productImport':
  allow('manager','stock');importProducts();break;
 case 'move':
  allow('manager','stock');$p=q('SELECT * FROM goods WHERE id=? AND branch=?',num('id',1,1),$b)->fetch();guard($p);
  $qty=num('qty',1,1000);guard($p['unit']==='كجم'||$qty%1000===0);
  $kind=choice('kind',['supply','damage','expired']);
  guard($kind==='supply'||$p['stock']>=$qty,'الرصيد غير كافٍ');
  q('UPDATE goods SET stock=stock+? WHERE id=?',$kind==='supply'?$qty:-$qty,$p['id']);
  if($kind==='supply'){
   q('INSERT INTO lots(product,qty,cost,expiry) VALUES(?,?,?,?)',$p['id'],$qty,$p['cost'],empty($in['expiry'])?null:txt('expiry',10));
   $moveCost=round($qty*$p['cost']/1000);
  }else [, $moveCost]=takeLots($p['id'],$qty,$kind);
  entry($kind,$moveCost,$p['name'].' × '.($qty/1000).' · '.txt('details'));break;
 case 'supplier':allow('manager','stock');q('INSERT INTO suppliers(branch,name,phone) VALUES(?,?,?)',$b,txt('name'),txt('phone',24));break;
 case 'finance':allow('manager');entry(choice('kind',['expense','tax_payment','due','debt','paid','received']),num('amount',1),txt('details',200));break;
 case 'open':case 'close':
  allow('cashier','manager');
  $shift=q('SELECT id,opening FROM shifts WHERE branch=? AND worker=? AND closed IS NULL',$b,$uid)->fetch();
  if($action==='open'){
   guard(!$shift,'لديك وردية مفتوحة');q('INSERT INTO shifts(branch,worker,opening) VALUES(?,?,?)',$b,$uid,num('amount'));
  }else{
   guard($shift,'لا توجد وردية');
   $sum=q("SELECT COALESCE(SUM(total-refund),0) FROM receipts WHERE shift_id=? AND stage='done' AND method='cash'",$shift['id'])->fetchColumn();
   q('UPDATE shifts SET closed=NOW(),expected=?,counted=? WHERE id=?',$sum+$shift['opening'],num('amount'),$shift['id']);
  }break;
 case 'sale':
  $kind=choice('kind',['pos','pickup','delivery']);$pos=$kind==='pos';$delivery=$kind==='delivery';
  $shift=null;
  if($pos){
   allow('cashier','manager');$shift=q('SELECT id FROM shifts WHERE branch=? AND worker=? AND closed IS NULL',$b,$uid)->fetchColumn();guard($shift,'افتح الوردية أولًا');
  }else allow('guest','customer');
  $basket=$in['basket']??null;guard(is_array($basket)&&count($basket)>0&&count($basket)<=100);
  $cost=0;$lines=[];$fee=$delivery?$branch['fee']:0;$total=$fee;
  foreach($basket as $id=>$qty){
   guard(is_int($id)&&is_int($qty)&&$qty>0&&$qty<=1000000);
   $p=q('SELECT * FROM goods WHERE branch=? AND id=? FOR UPDATE',$b,$id)->fetch();
   guard($p&&$qty<=$p['stock'],'المنتج غير متاح أو الكمية غير كافية');
   guard($qty%($p['unit']==='كجم'?1:1000)===0);
   $price=$qty>=$p['threshold']*1000?$p['bulk']:$p['price'];
   $price=(int)round($price*(100-$p['discount'])/100);
   $amount=(int)round($qty*$price/1000);guard($amount>0);
   $total+=$amount;[$parts,$lineCost]=takeLots($id,$qty);$cost+=$lineCost;
   $lines[]=['parts'=>$parts,'cost'=>$lineCost,'id'=>$id,'qty'=>$qty,'name'=>$p['name'],'unit'=>$p['unit'],'price'=>$price,'amount'=>$amount];
   q('UPDATE goods SET stock=stock-? WHERE id=?',$qty,$id);
  }

  $method=choice('method',['cash','transfer']);$currency=choice('currency',['ILS','USD']);
  $lat=$lng=null;
  if($delivery&&(($in['lat']??'')!==''||($in['lng']??'')!=='')){
   $lat=num('lat',-900000000,10000000,900000000)/1e7;
   $lng=num('lng',-1800000000,10000000,1800000000)/1e7;
  }
  $distance=null;
  if($delivery&&$branch['km']){
   $quote=routePrice($branch,$lat,$lng);
   $distance=$quote['meters'];$total+=$quote['fee']-$fee;$fee=$quote['fee'];
  }
  guard($total===($in['total']??null)&&$branch['rate']===($in['rate']??null),'تغيّر السعر، حدّث الصفحة');
  guard(!$pos||$method==='cash'||in_array($role,['owner','merchant','manager','cashier']));
  $phone=$pos?null:txt('phone',24);
  guard($pos||preg_match('/^\+?[0-9]{7,15}$/D',$phone),'تحقق من رقم الهاتف');
  q('INSERT INTO receipts(branch,customer,shift_id,method,kind,stage,buyer,phone,address,lat,lng,line_items,fee,total,cost,currency,rate,request_id,completed) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
   $b,$uid,$shift,$method,$kind,$pos&&$method==='cash'?'done':'new',$pos?'بيع مباشر':txt('buyer'),$phone,$delivery?txt('address',300):null,$lat,$lng,json_encode($lines),$fee,$total,$cost,$currency,$branch['rate'],txt('request',36),$pos&&$method==='cash'?date('Y-m-d H:i:s'):null);
  $rid=(int)$db->lastInsertId();
  $pct=q('SELECT commission FROM shops WHERE id=?',$branch['shop'])->fetchColumn();
  $vat=round($total*$branch['tax']/(10000+$branch['tax']));
  $commission=round(($total-$fee)*$pct/10000);
  q('UPDATE receipts SET vat=?,commission=?,distance=? WHERE id=?',$vat,$commission,$distance,$rid);
  if($method==='transfer')storeProof($rid);
  if($pos&&$method==='cash'){
   if($vat)entry('vat',$vat,'ضريبة مبيعات',$rid);
   if($commission)entry('commission',$commission,'عمولة المنصة',$rid);
  }
  foreach($lines as &$line){unset($line['parts'],$line['cost']);}unset($line);
  $extra['receipt']=['vat'=>$vat]+['id'=>$rid,'lines'=>$lines,'total'=>$total,'fee'=>$fee,'currency'=>$currency,'rate'=>$branch['rate'],'method'=>$method,'created'=>date('Y-m-d H:i')];
  break;
 case 'stage':
  allow('manager','driver');$r=q('SELECT * FROM receipts WHERE id=? AND branch=?',num('id',1,1),$b)->fetch();guard($r);
  $next=choice('stage',['ready','route','done','cancel','returned']);
  $delivery=$r['kind']==='delivery';
  if($role==='driver')guard($uid===$r['driver']&&$next==='done'&&$r['stage']==='route');
  $allowed=['new'=>['ready','cancel'],'ready'=>[$delivery?'route':'done','cancel'],'route'=>['done','cancel'],'done'=>['returned']];
  guard(in_array($next,$allowed[$r['stage']]??[],true),'انتقال غير متاح');
  if($next==='route'){
   $driver=num('driver',1,1);
   guard(q("SELECT id FROM members WHERE id=? AND branch=? AND role='driver'",$driver,$b)->fetchColumn());
   q('UPDATE receipts SET driver=? WHERE id=?',$driver,$r['id']);
  }
  if($next==='returned'){refund($r,null);break;}
  if($next==='cancel'){
   foreach(json_decode($r['line_items'],true) as $line)restorePart($line,0,$line['qty'],$line['cost']??0);
  }elseif($r['method']==='transfer')guard(q("SELECT receipt FROM proof WHERE receipt=? AND verdict='approved'",$r['id'])->fetchColumn(),'يجب اعتماد الحوالة أولًا');
  if($next==='done'){
   if($r['vat'])entry('vat',$r['vat'],'ضريبة مبيعات',$r['id']);
   if($r['commission'])entry('commission',$r['commission'],'عمولة المنصة',$r['id']);
  }
  q("UPDATE receipts SET stage=?,completed=IF(?='done',NOW(),completed) WHERE id=?",$next,$next,$r['id']);break;
 default:require __DIR__.'/commerce/actions.php';
 }
 $db->commit();
 if($role==='guest'&&isset($rid))$_SESSION['guest_orders']=array_slice([...($_SESSION['guest_orders']??[]),$rid],-50);
 if(isset($rid)&&!$pos){
  require_once __DIR__.'/notifications.php';
  try{
   $settings=json_decode(getenv('SHOP_ALERTS')?:'{}',true)[$branch['shop']]??[];
   $result=notifyOrder($rid,$total,$method,null,'₪',$settings);
   q('UPDATE receipts SET notice=? WHERE id=?',$result,$rid);
  }catch(Throwable $e){error_log('Market notification failed');}
 }
 $me=member();$role=$me['role']??'guest';$b=(int)($me['branch']??$b);
 if($managementPortal&&!$me){
  echo json_encode(['token'=>$_SESSION['token'],'me'=>null]);exit;
 }
 $admin=in_array($role,['owner','manager','merchant']);
 $shops=q('SELECT id,name FROM shops')->fetchAll();
 $branches=q('SELECT b.*,s.name shopName FROM branches b JOIN shops s ON b.shop=s.id ORDER BY b.id')->fetchAll();
 if($role==='merchant'){
  $shops=array_values(array_filter($shops,fn($s)=>$s['id']===$me['shop']));
  $branches=array_values(array_filter($branches,fn($br)=>$br['shop']===$me['shop']));
 }
 if(!empty($me['branch']))$branches=array_values(array_filter($branches,fn($br)=>$br['id']===$b));
 if(!in_array($b,array_column($branches,'id')))$b=$branches[0]['id']??0;
 if($b&&in_array($role,['owner','merchant'])){
  $shop=q('SELECT s.* FROM shops s JOIN branches br ON s.id=br.shop WHERE br.id=?',$b)->fetch();
  $extra['plan']=$shop;
  $db->beginTransaction();
  $extra['billing']=collectFees($shop['id']);$db->commit();
  $extra['overview']=q("SELECT b.name,b.id,COALESCE(SUM(r.total-r.refund),0) net FROM branches b LEFT JOIN receipts r ON r.branch=b.id AND r.stage='done' WHERE b.shop=? GROUP BY b.id",$shop['id'])->fetchAll();
 }
 if($admin||$role==='stock'){
  $extra['lots']=q('SELECT l.*,g.name FROM lots l JOIN goods g ON g.id=l.product WHERE g.branch=? ORDER BY l.id DESC',$b)->fetchAll();
  $extra['bills']=q('SELECT f.*,s.name FROM supplier_bills f JOIN suppliers s ON f.supplier=s.id WHERE s.branch=? ORDER BY f.id DESC',$b)->fetchAll();
 }
 $extra['likes']=$role==='customer'?q('SELECT product FROM favorites WHERE member=?',$me['id'])->fetchAll(PDO::FETCH_COLUMN):[];
 $fields=$admin||$role==='stock'?'*':'id,name,category,barcode,unit,price,bulk,threshold,stock,expiry,image,english,discount,description';
 $goods=q("SELECT $fields,EXISTS(SELECT 1 FROM product_images i WHERE i.product=goods.id) hasImage FROM goods WHERE branch=? ORDER BY id",$b)->fetchAll();
 foreach($goods as &$g){
  $g['stock']=(int)q('SELECT COALESCE(SUM(qty),0) FROM lots WHERE product=? AND (expiry IS NULL OR expiry>=CURDATE())',$g['id'])->fetchColumn();
  $g['expiry']=null;
 }unset($g);
 $staff=$admin?q('SELECT id,name,role FROM members WHERE branch=?',$b)->fetchAll():[];
 $suppliers=$admin||$role==='stock'?q('SELECT * FROM suppliers WHERE branch=?',$b)->fetchAll():[];
 $journal=$admin?q('SELECT * FROM journal WHERE branch=? ORDER BY id DESC',$b)->fetchAll():[];
 $shifts=$admin?q('SELECT * FROM shifts WHERE branch=? ORDER BY id DESC',$b)->fetchAll():($role==='cashier'?q('SELECT * FROM shifts WHERE branch=? AND worker=? ORDER BY id DESC',$b,$me['id'])->fetchAll():[]);
 $orders=[];
 $ids=array_map('intval',$_SESSION['guest_orders']??[]);
 if($me||$ids){
  $where=match($role){'guest'=>'customer IS NULL AND id IN ('.implode(',',$ids).')','owner','manager','merchant'=>'1','driver'=>'driver=?','customer','cashier'=>'customer=?',default=>'0'};
  $orders=q("SELECT * FROM receipts WHERE branch=? AND $where ORDER BY id DESC",$b,...(str_contains($where,'?')?[$me['id']]:[]))->fetchAll();
  foreach($orders as &$o){
   unset($o['request_id']);if(!$admin)unset($o['cost']);
   $o['lines']=json_decode($o['line_items'],true);unset($o['line_items']);
   if(!$admin){
    unset($o['commission'],$o['notice']);
    foreach($o['lines'] as &$l){unset($l['parts'],$l['cost']);}unset($l);
   }
   if($o['method']==='transfer')$o['verdict']=q('SELECT verdict FROM proof WHERE receipt=?',$o['id'])->fetchColumn();
  }
 }
 echo json_encode($extra+['token'=>$_SESSION['token'],'branch'=>$b]+compact('me','goods','staff','suppliers','orders','journal','branches','shifts','shops'));
}catch(Throwable $e){
 if(isset($db)&&$db->inTransaction())$db->rollBack();
 http_response_code(422);
 if(!($e instanceof DomainException))error_log('market '.$e->getCode().' line '.$e->getLine());
 echo json_encode(['error'=>$e instanceof DomainException?$e->getMessage():($e->getCode()==='23000'?'السجل مكرر أو غير صالح':'تعذر حفظ العملية')]);
}
