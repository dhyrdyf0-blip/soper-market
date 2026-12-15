<?php
if(PHP_SAPI!=='cli')exit;
if (getenv('QITAF_XAMPP_PORT')) {
    set_exception_handler(function(Throwable $error){
        $code=$error instanceof PDOException ? (int)($error->errorInfo[1]??0) : 0;
        if ($code===1045) exit(21);
        $message=match ($code) {
            1044 => 'Database user needs permission to create or access the Qitaf database.',
            2002,2003 => 'Cannot connect to XAMPP MySQL. Check the MySQL log in XAMPP.',
            default => 'Setup failed. Check PHP and MySQL versions and database permissions.'
        };
        fwrite(STDERR, "$message (code $code)\n");
        exit(1);
    });
}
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
