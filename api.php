<?php
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
session_start(['cookie_httponly'=>true,'cookie_samesite'=>'Lax','use_strict_mode'=>true,'cookie_secure'=>isset($_SERVER['HTTPS'])]);
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));

function check($ok, $message='تحقق من البيانات المدخلة') {
    if (!$ok) throw new DomainException($message);
}
function field($key,$max) {
    global $input;
    $s=$input[$key]??null;
    check(is_string($s) && trim($s)!=='' && preg_match('/^.{1,'.$max.'}$/usD',$s));
    return trim($s);
}
function number($n,$min=1,$max=100000000) {
    check(is_int($n) && $n >= $min && $n <= $max);
    return $n;
}
function query($sql,...$args) {
    global $db;
    $stmt=$db->prepare($sql);
    $stmt->execute($args);
    return $stmt;
}
function account() {
    return query('SELECT id,name,admin FROM users WHERE id=?',$_SESSION['id']??0)->fetch() ?: null;
}
require_once __DIR__.'/notifications.php';
function checkout($user) {
    global $input,$db;
    $method=field('payment',10);
    check(in_array($method,['cash','transfer'],true),'طريقة دفع غير صالحة');
    $phone=field('phone',20);
    $address=field('address',300);
    check(preg_match('/^[+]?[0-9]{7,15}$/D',$phone),'رقم الهاتف غير صالح');
    $cart=$input['cart']??null;
    check(is_array($cart) && count($cart)>0 && count($cart)<=100);
    ksort($cart,SORT_NUMERIC);
    $db->beginTransaction();
    $total=0;
    $lines=[];
    foreach ($cart as $id=>$line) {
        number($id);
        $qty=number($line['qty']??null,1,999);
        $p=query('SELECT * FROM products WHERE id=? AND active=1 FOR UPDATE',$id)->fetch();
        check($p && $p['stock'] >= $qty,'الكمية غير متاحة، حدّث الصفحة وراجع السلة');
        $discount=([1=>20,3=>15,5=>10,11=>20])[$id]??0;
        $p['price']=(int)round($p['price']*(100-$discount)/100);
        check($p['price']===($line['price']??null),'تغيّر السعر، حدّث الصفحة وراجع السلة');
        $total+=$qty*$p['price'];
        $lines[]=[$id,$p['name'],$p['unit'],$p['price'],$qty];
        query('UPDATE products SET stock=stock-? WHERE id=?',$qty,$id);
    }
    query('INSERT INTO orders(user_id,phone,address,total) VALUES(?,?,?,?)',$user['id'],$phone,$address,$total);
    $order=$db->lastInsertId();
    foreach($lines as $line) query('INSERT INTO items VALUES(?,?,?,?,?,?)',$order,...$line);
    query('INSERT INTO order_payments(order_id,method) VALUES(?,?)',$order,$method);
    $db->commit();
    // Notification failure must never roll back a sale.
    try {
        $channel=notifyOrder($order,$total,$method);
        query('UPDATE order_payments SET notification=? WHERE order_id=?',$channel,$order);
    } catch(Throwable $e){error_log('Notification unavailable for order '.$order);}
    return $order;
}
try {
    $db=new PDO('mysql:host='.(getenv('DB_HOST')?:'db').';dbname=market;charset=utf8mb4','market',getenv('DB_PASSWORD'),[
        PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC
    ]);
    $user=account();
    $images=array_map(fn($f)=>basename($f,'.png'),glob(__DIR__.'/public/*.png'));
    if ($_SERVER['REQUEST_METHOD']==='POST') {
        check(hash_equals($_SESSION['csrf'],$_SERVER['HTTP_X_CSRF']??''),'حدّث الصفحة لتجديد الجلسة');
        $input=json_decode(file_get_contents('php://input'),true);
        $action=$input['action']??'';
        switch($action) {
            case 'register':
            case 'login':
                $email=field('email',254);
                check(filter_var($email,FILTER_VALIDATE_EMAIL),'البريد غير صالح');
                $pass=$input['password']??null;
                check(is_string($pass) && strlen($pass)>=8 && strlen($pass)<=72 && !str_contains($pass,chr(0)),'كلمة المرور من 8 إلى 72 بايت');
                if ($action==='register') {
                    query('INSERT INTO users(name,email,password) VALUES(?,?,?)',field('name',80),$email,password_hash($pass,PASSWORD_DEFAULT));
                    $id=$db->lastInsertId();
                } else {
                    $row=query('SELECT * FROM users WHERE email=?',$email)->fetch();
                    check($row && password_verify($pass,$row['password']),'بيانات الدخول غير صحيحة');
                    $id=$row['id'];
                }
                session_regenerate_id(true);
                $_SESSION['id']=$id;
                break;
            case 'logout':
                session_regenerate_id(true);
                $_SESSION=['csrf'=>bin2hex(random_bytes(32))];
                break;
            case 'checkout':
                check($user,'سجّل الدخول أولاً');
                $created=checkout($user);
                break;
            case 'save':
                check($user['admin']??false,'غير مصرح');
                $image=field('image',60);
                check(in_array($image,$images,true));
                $values=[field('name',100),field('category',60),field('unit',50),$image,number($input['price']??null,1,1000000),number($input['stock']??null,0),number($input['active']??null,0,1)];
                if(empty($input['id'])) {
                    query('INSERT INTO products(name,category,unit,image,price,stock,active) VALUES(?,?,?,?,?,?,?)',...$values);
                } else {
                    $values[]=number($input['id']);
                    $values[]=number($input['previousStock']??null,0);
                    query('UPDATE products SET name=?,category=?,unit=?,image=?,price=?,stock=?,active=? WHERE id=? AND stock=?',...$values);
                    check(query('SELECT ROW_COUNT()')->fetchColumn()>0,'لم يتغير المنتج أو تغيّر المخزون، حدّث الصفحة');
                }
                break;
            case 'advance':
                check($user['admin']??false,'غير مصرح');
                check(query('UPDATE orders SET status=status+1 WHERE id=? AND status=? AND status<3',number($input['id']??null),number($input['status']??null,0,2))->rowCount(),'حدّث الطلبات');
                break;
            default: check(false);
        }
        $user=account();
    }
    $admin=$user['admin']??false;
    $products=query('SELECT * FROM products'.($admin?'':' WHERE active=1').' ORDER BY id')->fetchAll();
    $orders=[];
    if($user) {
        $orders=query('SELECT o.*,u.name,p.method AS payment,p.notification FROM orders o LEFT JOIN order_payments p ON p.order_id=o.id JOIN users u ON o.user_id=u.id WHERE ?=1 OR o.user_id=? ORDER BY o.id DESC',(int)$admin,$user['id'])->fetchAll();
        foreach($orders as &$order) $order['items']=query('SELECT * FROM items WHERE order_id=?',$order['id'])->fetchAll();
    }
    echo json_encode(['created'=>$created??null,'csrf'=>$_SESSION['csrf']]+compact('user','products','orders','images'));
} catch(Throwable $e) {
    if(isset($db) && $db->inTransaction()) $db->rollBack();
    $duplicate=($e->errorInfo[1]??0)===1062;
    $known=$duplicate || $e instanceof DomainException;
    http_response_code($known?422:500);
    if(!$known) error_log($e->getMessage());
    echo json_encode(['error'=>$duplicate?'البريد مستخدم بالفعل':($known?$e->getMessage():'تعذر تنفيذ العملية')]);
}
