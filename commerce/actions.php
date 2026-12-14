<?php
switch($action){
case 'merchant':
 allow();
 $shop=num('shop',1,1);
 guard(q('SELECT id FROM shops WHERE id=?',$shop)->fetchColumn());
 $email=txt('email',160);$pw=txt('password',72);
 guard(filter_var($email,FILTER_VALIDATE_EMAIL)&&strlen($pw)>=12&&strlen($pw)<=72);
 q("INSERT INTO members(name,email,hash,role,shop) VALUES(?,?,?,'merchant',?)",txt('name'),$email,password_hash($pw,PASSWORD_DEFAULT),$shop);
 break;
case 'plan':
 allow();
 $shop=$branch['shop'];
 q('SELECT id FROM shops WHERE id=? FOR UPDATE',$shop);
 dueMonths($shop);
 q("UPDATE shops SET monthly=?,commission=?,start_month=COALESCE(start_month,?) WHERE id=?",num('monthly'),num('commission',0,100,10000),date('Y-m'),$shop);
 dueMonths($shop);
 break;
case 'settle':
 allow();
 $amount=num('amount',1);$period=txt('period',7);
 $plans=array_column(collectFees($branch['shop']),null,'period');
 $row=$plans[$period]??null;
 guard($row&&$amount<=$row['fees']+$row['monthly']-$row['paid'],'أعلى من المتبقي');
 entry('settle',$amount,$period);break;
case 'offer':
 allow('manager');
 q('UPDATE goods SET discount=?,english=? WHERE branch=? AND id=?',num('discount',0,1,99),txt('english'),$b,num('id',1,1));break;
case 'like':
 guard($role==='customer');$id=num('id',1,1);
 guard(q('SELECT id FROM goods WHERE branch=? AND id=?',$b,$id)->fetchColumn());
 if(!q('DELETE FROM favorites WHERE member=? AND product=?',$uid,$id)->rowCount())q('INSERT INTO favorites VALUES(?,?)',$uid,$id);
 break;
case 'shipping':
 allow('manager');
 q('UPDATE branches SET latitude=?,longitude=?,km=?,tax=? WHERE id=?',num('latitude',-900000000,10000000,900000000)/1e7,num('longitude',-1800000000,10000000,1800000000)/1e7,num('km',0,100,100000),num('tax',0,100,10000),$b);break;
case 'quote':
 $extra['quote']=routePrice($branch,num('lat',-900000000,10000000,900000000)/1e7,num('lng',-1800000000,10000000,1800000000)/1e7);
 break;
case 'purchase':purchase();break;
case 'paybill':
 allow('manager');$id=num('id',1,1);$amount=num('amount',1);
 $bill=q('SELECT f.* FROM supplier_bills f JOIN suppliers s ON f.supplier=s.id WHERE f.id=? AND s.branch=? FOR UPDATE',$id,$b)->fetch();
 guard($bill&&$bill['paid']+$amount<=$bill['total'],'أعلى من رصيد الفاتورة');
 q('UPDATE supplier_bills SET paid=paid+? WHERE id=?',$amount,$id);
 entry('paid',$amount,'سداد فاتورة '.$bill['ref']);break;
case 'partial':
 allow('manager');
 refund(q('SELECT * FROM receipts WHERE id=? AND branch=?',num('id',1,1),$b)->fetch(),[num('product',1,1),num('qty',1,1000)]);
 break;
case 'approve':
 allow('manager');
 $id=num('id',1,1);
 guard(q("UPDATE proof p JOIN receipts r ON r.id=p.receipt SET p.verdict=?,p.reviewer=? WHERE p.receipt=? AND p.verdict='pending' AND r.branch=? AND r.stage='new'",choice('verdict',['approved','rejected']),$uid,$id,$b)->rowCount(),'تعذّر الاعتماد');
 break;
case 'proof':
 allow('manager');
 $image=q('SELECT p.content FROM proof p JOIN receipts r ON r.id=p.receipt WHERE r.branch=? AND r.id=?',$b,num('id',1,1))->fetchColumn();
 guard($image);
 $extra['image']='data:'.getimagesizefromstring($image)['mime'].';base64,'.base64_encode($image);break;
default:guard(false);
}
