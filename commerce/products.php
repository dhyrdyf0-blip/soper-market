<?php
function productBarcode(): string {
    global $in;
    $code=$in['barcode']??'';
    guard(is_string($code)&&preg_match('/^[0-9]{1,45}$/D',trim($code)),'أدخل رقم الباركود بالأرقام فقط');
    return trim($code);
}
function productExpiry(): ?string {
    global $in;
    $expiry=$in['expiry']??'';
    if ($expiry==='') return null;
    guard(is_string($expiry)&&preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D',$expiry,$parts)&&checkdate((int)$parts[2],(int)$parts[3],(int)$parts[1]),'تاريخ الانتهاء غير صحيح');
    return $expiry;
}
function saveProduct(bool $edit=false): void {
    global $in,$b;
    $id=$edit?num('id',1,1):0;
    if ($edit) guard(q('SELECT id FROM goods WHERE id=? AND branch=?',$id,$b)->fetchColumn(),'الصنف غير موجود في الفرع');
    $code=productBarcode();
    guard(!q('SELECT id FROM goods WHERE branch=? AND barcode=? AND id<>?',$b,$code,$id)->fetchColumn(),'رقم الباركود مستخدم في هذا الفرع');
    $name=txt('name');$category=txt('category',60);
    $description=$in['description']??'';
    guard(is_string($description)&&preg_match('/^.{0,500}$/usD',$description),'الوصف لا يتجاوز 500 حرف');
    $pic=$in['image']??'basket';
    guard(is_string($pic)&&preg_match('/^[a-z_]{1,45}$/D',$pic)&&is_file(__DIR__."/../public/$pic.png"),'اختر صورة صالحة');
    $cost=num('cost');$price=num('price',1);
    $bulk=($in['bulk']??'')===''?$price:num('bulk',1);
    $threshold=($in['threshold']??'')===''?1:num('threshold',1,1);
    $upload=$in['imageData']??'';
    if ($upload!=='') {
        guard(is_string($upload)&&strlen($upload)<=2000000,'الصورة أكبر من 1.5 ميغابايت');
        $raw=base64_decode($upload,true);
        $info=$raw===false?false:@getimagesizefromstring($raw);
        guard($info&&in_array($info['mime'],['image/png','image/jpeg','image/webp'],true)&&$info[0]<=8192&&$info[1]<=8192,'اختر صورة PNG أو JPEG أو WebP صالحة');
    }
    if ($edit) {
        q('UPDATE goods SET name=?,category=?,barcode=?,image=?,description=?,cost=?,price=?,bulk=?,threshold=? WHERE id=? AND branch=?',
            $name,$category,$code,$pic,$description,$cost,$price,$bulk,$threshold,$id,$b);
    } else {
        $unit=choice('unit',['كجم','قطعة','عبوة','كرتونة']);
        $stock=num('stock',0,1000);guard($unit==='كجم'||$stock%1000===0,'الكمية يجب أن تكون عددًا صحيحًا');
        q('INSERT INTO goods(branch,name,category,image,barcode,description,unit,stock,cost,price,bulk,threshold,expiry) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
            $b,$name,$category,$pic,$code,$description,$unit,$stock,$cost,$price,$bulk,$threshold,productExpiry());
        $id=(int)$GLOBALS['db']->lastInsertId();
        q('INSERT INTO lots(product,qty,cost,expiry) SELECT id,stock,cost,expiry FROM goods WHERE id=?',$id);
    }
    if ($upload!=='') {
        q('INSERT INTO product_images(product,mime,bytes) VALUES(?,?,?) ON DUPLICATE KEY UPDATE mime=VALUES(mime),bytes=VALUES(bytes)',$id,$info['mime'],$raw);
    } elseif ($edit&&($in['removeImage']??false)) {
        q('DELETE FROM product_images WHERE product=?',$id);
    }
}
function importProducts(): void {
    global $in;
    $rows=$in['rows']??null;
    guard(is_array($rows)&&array_is_list($rows)&&count($rows)>0&&count($rows)<=500,'اختر ملفًا فيه من 1 إلى 500 صنف');
    foreach ($rows as $i=>$record) {
        $row=(int)($record['row']??($i+2));
        guard(is_array($record)&&is_array($record['values']??null),"صف غير صالح: $row");
        $in=$record['values'];
        unset($in['imageData'],$in['removeImage']);
        try {saveProduct();}
        catch (DomainException $error) {throw new DomainException("الصف $row: ".$error->getMessage());}
        catch (PDOException $error) {if ($error->getCode()==='23000')throw new DomainException("الصف $row: سجل مكرر أو بيانات غير صالحة");throw $error;}
    }
}
