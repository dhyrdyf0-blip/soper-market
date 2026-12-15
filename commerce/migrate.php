<?php
$columns=[
 'members'=>['shop'=>'INT NULL'],
 'shops'=>['monthly'=>'INT DEFAULT 0','commission'=>'INT DEFAULT 0','start_month'=>'CHAR(7)'],
 'branches'=>['tax'=>'INT DEFAULT 0','km'=>'INT DEFAULT 0','latitude'=>'DECIMAL(10,7)','longitude'=>'DECIMAL(10,7)'],
 'goods'=>['discount'=>'INT DEFAULT 0','english'=>'VARCHAR(90)','description'=>'VARCHAR(500)'],
 'receipts'=>['vat'=>'BIGINT DEFAULT 0','commission'=>'BIGINT DEFAULT 0','refund'=>'BIGINT DEFAULT 0','distance'=>'INT','notice'=>'VARCHAR(20)'],
];
foreach($columns as $table=>$fields){
 $existing=$db->query("SHOW COLUMNS FROM $table")->fetchAll(PDO::FETCH_COLUMN);
 foreach($fields as $name=>$type)if(!in_array($name,$existing))$db->exec("ALTER TABLE $table ADD $name $type");
}
$db->exec('INSERT INTO lots(product,qty,cost,expiry) SELECT id,stock,cost,expiry FROM goods g WHERE NOT EXISTS(SELECT 1 FROM lots WHERE product=g.id)');
