<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/commerce/database.php';
$db=marketDatabase(true);
$db->exec(file_get_contents(__DIR__.'/market.sql'));
if(!$db->query('SELECT COUNT(*) FROM members WHERE role="owner"')->fetchColumn()){
 if(in_array('--check-owner',$argv,true))exit(20);
 $pw=rtrim((string)fgets(STDIN),"\r\n");
 if(strlen($pw)<12||strlen($pw)>72){fwrite(STDERR,"Use 12-72 bytes\n");exit(1);}
 $db->prepare("INSERT INTO members(name,email,hash,role) VALUES('مدير المنصة','owner@qitaf.local',?,'owner')")->execute([password_hash($pw,PASSWORD_DEFAULT)]);
}
require __DIR__.'/commerce/migrate.php';
