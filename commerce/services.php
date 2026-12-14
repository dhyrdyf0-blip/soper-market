<?php
function dueMonths($shop){
 $s=q('SELECT * FROM shops WHERE id=? FOR UPDATE',$shop)->fetch();
 guard($s);
 for($month=$s['start_month'];$month && $month<=date('Y-m');$month=date('Y-m',strtotime("$month-01 +1 month"))){
  q('INSERT IGNORE INTO platform_fees VALUES(?,?,?)',$shop,$month,$s['monthly']);
 }
}
function takeLots($id,$qty,$kind='sale'){
 $filter=match($kind){
 'sale'=>' AND (expiry IS NULL OR expiry>=CURDATE())',
 'expired'=>' AND expiry<CURDATE()',default=>''};
 $parts=[];$cost=0;
 foreach(q("SELECT * FROM lots WHERE product=? AND qty>0 $filter ORDER BY expiry IS NULL,expiry,id FOR UPDATE",$id)->fetchAll() as $lot){
  $n=min($qty,$lot['qty']);$qty-=$n;
  q('UPDATE lots SET qty=qty-? WHERE id=?',$n,$lot['id']);
  $parts[]=['lot'=>$lot['id'],'qty'=>$n,'cost'=>$lot['cost']];
  $cost+=$n*$lot['cost'];
  if(!$qty)break;
 }
 guard(!$qty,'لا توجد كمية كافية في الدفعات المناسبة');
 return [$parts,(int)round($cost/1000)];
}
function lotValue($parts,$qty){
 $value=0;
 foreach($parts as $part){
  $take=min($qty,$part['qty']);
  $value+=$take*$part['cost'];
  $qty-=$take;
 }
 return (int)round($value/1000);
}
function restorePart($line,$before,$qty,$cost){
 global $b;
 q('UPDATE goods SET stock=stock+? WHERE id=? AND branch=?',$qty,$line['id'],$b);
 if(empty($line['parts'])){
  // Pre-migration sales have no expiry provenance. Quarantine their returns.
  q("INSERT INTO lots(product,qty,cost,expiry) VALUES(?,?,?,'2000-01-01')",$line['id'],$qty,round($cost*1000/$qty));return;
 }
 foreach($line['parts'] as $part){
  $skip=min($before,$part['qty']);$before-=$skip;
  $n=min($qty,$part['qty']-$skip);
  if($n)q('UPDATE lots SET qty=qty+? WHERE id=? AND product=?',$n,$part['lot'],$line['id']);
  $qty-=$n;
 }
 guard(!$qty);
}
function refund($r,$partial){
 global $b;
 guard($r&&$r['stage']==='done','الطلب غير قابل للإرجاع');
 $lines=json_decode($r['line_items'],true);
 $amount=$cost=$allQty=$remaining=0;
 foreach($lines as &$line){
  $before=$line['returned']??0;
  $qty=$line['qty'];$left=$qty-$before;
  $n=$partial?($partial[0]===$line['id']?$partial[1]:0):$left;
  guard($n<=$left&&($line['unit']==='كجم'||$n%1000===0),'تجاوز الكمية القابلة للإرجاع');
  $remaining+=$left-$n;
  if(!$n)continue;
  $allQty+=$n;
  $share=fn($value)=>round($value*(($before+$n)/$qty))-round($value*($before/$qty));
  $amount+=$share($line['amount']);
  $lineCost=$share($line['cost']??round($r['cost']*$line['amount']/max(1,$r['total']-$r['fee'])));
  if(!empty($line['parts'])){
   $lineCost=lotValue($line['parts'],$before+$n)-lotValue($line['parts'],$before);
  }
  $cost+=$lineCost;
  restorePart($line,$before,$n,$lineCost);
  $line['returned']=$before+$n;
 }
 guard($allQty>0);
 if(!$remaining){
  $amount=$r['total']-$r['refund'];
  $cost=$r['cost']-q("SELECT COALESCE(SUM(cost),0) FROM journal WHERE receipt=? AND kind='return'",$r['id'])->fetchColumn();
 }
 $prior=$r['refund'];
 $net=$r['total']-$r['fee'];
 foreach(['commission'=>'commission_credit','vat'=>'tax_credit'] as $key=>$type){
  $den=$key==='vat'?$r['total']:$net;
  $reverse=round($r[$key]*min(1,($prior+$amount)/$den))-round($r[$key]*min(1,$prior/$den));
  if($reverse)entry($type,$reverse,'عكس قيد البيع',$r['id']);
 }
 entry('return',$amount,$remaining?'مرتجع جزئي':'إكمال الإرجاع',$r['id'],$cost);
 q('UPDATE receipts SET refund=refund+?,line_items=?,stage=? WHERE id=?',$amount,json_encode($lines),$remaining?'done':'returned',$r['id']);
}
function routePrice($br,$lat,$lng){
 guard($br['latitude']!==null&&$lat!==null&&$lng!==null,'حدّد نقطة التوصيل');
 $key=hash('sha256',json_encode([$br['id'],$br['latitude'],$br['longitude'],$lat,$lng,$br['km'],$br['fee']]));
 if(($_SESSION['quote']['key']??'')===$key && $_SESSION['quote']['until']>time())return $_SESSION['quote'];
 $url=rtrim(getenv('ROUTER_URL')?:'https://router.project-osrm.org','/').'/route/v1/driving/'.$br['longitude'].','.$br['latitude'].";$lng,$lat?overview=false";
 $ch=curl_init($url);
 curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>6,CURLOPT_USERAGENT=>'Qitaf/1.0']);
 $response=json_decode(curl_exec($ch)?:'{}',true);
 guard(curl_getinfo($ch,CURLINFO_HTTP_CODE)===200&&($response['code']??'')==='Ok'&&isset($response['routes'][0]['distance']),'تعذّر حساب الطريق. أعد المحاولة أو اختر الاستلام من الفرع');
 $meters=(int)ceil($response['routes'][0]['distance']);
 guard($meters>=0&&$meters<=250000,'خارج نطاق التوصيل');
 return $_SESSION['quote']=['key'=>$key,'meters'=>$meters,'fee'=>$br['fee']+(int)round($br['km']*$meters/1000),'until'=>time()+300];
}
function storeProof($id){
 global $in;
 $value=$in['proof']??null;guard(is_string($value)&&strlen($value)<=2000000);
 $bytes=base64_decode($value,true);
 guard($bytes&&strlen($bytes)<=1500000,'الحد الأقصى 1.5 ميغابايت');
 $img=@getimagesizefromstring($bytes);
 guard($img&&in_array($img['mime'],['image/jpeg','image/png'],true)&&$img[0]*$img[1]<=20000000,'صورة PNG أو JPEG مطلوبة');
 q('INSERT INTO proof(receipt,content) VALUES(?,?)',$id,$bytes);
}
function purchase(){
 global $b,$in;
 allow('manager','stock');
 $supplier=num('supplier',1,1);$id=num('product',1,1);
 guard(q('SELECT id FROM suppliers WHERE branch=? AND id=?',$b,$supplier)->fetchColumn());
 $p=q('SELECT * FROM goods WHERE branch=? AND id=?',$b,$id)->fetch();
 $qty=num('qty',1,1000);$cost=num('cost',1);$paid=num('paid');
 guard($p&&($p['unit']==='كجم'||$qty%1000===0));
 $total=(int)round($qty*$cost/1000);
 $tax=num('tax');guard($paid<=$total&&$tax<=$total&&$total>0);
 if($tax)$cost=(int)round(($total-$tax)*1000/$qty);
 q('INSERT INTO lots(product,qty,cost,expiry) VALUES(?,?,?,?)',$id,$qty,$cost,empty($in['expiry'])?null:txt('expiry',10));
 q('INSERT INTO supplier_bills(supplier,lot,ref,total,tax,paid) VALUES(?,?,?,?,?,?)',$supplier,q('SELECT LAST_INSERT_ID()')->fetchColumn(),txt('ref',60),$total,$tax,$paid);
 q('UPDATE goods SET stock=stock+?,cost=? WHERE id=?',$qty,$cost,$id);
 entry('supply',$total,txt('ref').' · '.$p['name']);
 if($total>$paid)entry('debt',$total-$paid,txt('ref').' · ذمة مورد');
 if($tax)entry('input_tax',$tax,txt('ref'));
}
function collectFees($shop){
 global $b;
 dueMonths($shop);
 return q("SELECT f.period,f.monthly,
 (SELECT COALESCE(SUM(IF(j.kind='commission',j.amount,-j.amount)),0) FROM journal j JOIN branches br ON br.id=j.branch WHERE br.shop=f.shop AND DATE_FORMAT(j.created,'%Y-%m')=f.period AND j.kind IN('commission','commission_credit')) AS fees,
 (SELECT COALESCE(SUM(j.amount),0) FROM journal j JOIN branches br ON br.id=j.branch WHERE br.shop=f.shop AND j.kind='settle' AND j.details=f.period) AS paid
 FROM platform_fees f WHERE f.shop=? ORDER BY f.period DESC",$shop)->fetchAll();
}
