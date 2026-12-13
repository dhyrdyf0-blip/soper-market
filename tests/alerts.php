<?php
require 'notifications.php';
foreach(['TELEGRAM_TOKEN','TELEGRAM_CHAT_ID','WA_TOKEN','WA_TO','WA_PHONE_ID','WA_TEMPLATE'] as $key)putenv("$key=test");
foreach(['telegram','whatsapp','failed'] as $expected){
    $calls=[];
    $mock=function($url,$payload)use(&$calls,$expected){
        $calls[]=$url;
        if(str_contains($url,'telegram'))return ['ok'=>$expected==='telegram'];
        return $expected==='whatsapp'?['messages'=>[['id'=>'accepted']]]:[];
    };
    $actual=notifyOrder(7,1000,'transfer',$mock);
    if($expected!==$actual||count($calls)!==($expected==='telegram'?1:2))exit(1);
    echo "$actual OK\n";
}
