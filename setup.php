<?php
if(PHP_SAPI!=='cli')exit;
$db=new PDO('mysql:host=db;dbname=market;charset=utf8mb4','market',getenv('DB_PASSWORD'));
$db->exec(file_get_contents(__DIR__.'/market.sql'));
if(!$db->query('SELECT COUNT(*) FROM members WHERE role="owner"')->fetchColumn()){
 $pw=rtrim(fgets(STDIN));
 if(strlen($pw)<12||strlen($pw)>72)exit("Use 12–72 bytes\n");
 $db->prepare("INSERT INTO members(name,email,hash,role) VALUES('مدير المنصة','owner@qitaf.local',?,'owner')")->execute([password_hash($pw,PASSWORD_DEFAULT)]);
}
require __DIR__.'/commerce/migrate.php';
