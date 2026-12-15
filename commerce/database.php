<?php
function marketDatabase(bool $setup=false): PDO {
    $local=__DIR__.'/../xampp.local.php';
    $options=[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false];
    $hosted=__DIR__.'/infinityfree.local.php';
    if (is_file($hosted)) {
        if (!defined('QITAF_HOSTED_DATABASE')) define('QITAF_HOSTED_DATABASE', true);
        $config=require $hosted;
        return new PDO(
            'mysql:host='.$config['host'].';dbname='.$config['database'].';charset=utf8mb4',
            $config['user'],$config['password'],$options
        );
    }
    if (!is_file($local)) {
        return new PDO('mysql:host=db;dbname=market;charset=utf8mb4','market',getenv('DB_PASSWORD'),$options);
    }
    $config=require $local;
    $port=(int)(getenv('QITAF_XAMPP_PORT') ?: $config['port']);
    $password=getenv('QITAF_XAMPP_PASSWORD');
    if ($password!==false) $config['password']=$password;
    $name=$config['database'];
    if (!preg_match('/^[a-zA-Z0-9_]{1,64}$/D',$name)||$port<1||$port>65535) {
        throw new InvalidArgumentException('Check database name and port in xampp.local.php');
    }
    $dsn="mysql:host=127.0.0.1;port=$port;charset=utf8mb4";
    if (!$setup) $dsn.=";dbname=$name";
    $db=new PDO($dsn,$config['user'],$config['password'],$options);
    if ($setup) {
        $db->exec("CREATE DATABASE IF NOT EXISTS `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $db->exec("USE `$name`");
    }
    return $db;
}
