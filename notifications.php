<?php
function sendJson(string $url,array $data,string $token=''):array {
    $headers=['Content-Type: application/json'];
    if($token!=='') $headers[]='Authorization: Bearer '.$token;
    $ch=curl_init($url);
    curl_setopt_array($ch,[
        CURLOPT_POST=>true,CURLOPT_HTTPHEADER=>$headers,
        CURLOPT_POSTFIELDS=>json_encode($data),CURLOPT_RETURNTRANSFER=>true,
        CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>6
    ]);
    $result=curl_exec($ch);
    $status=curl_getinfo($ch,CURLINFO_HTTP_CODE);
    if($status<200 || $status>=300 || !$result)return [];
    $body=json_decode($result,true);
    return is_array($body)?$body:[];
}

function notifyOrder($id,$total,$method,?callable $send=null,$currency='ر.س',?array $settings=null):string {
    $send ??= 'sendJson';
    $amount=number_format($total/100,2,'.','').' '.$currency;
    $payment=$method==='cash'?'كاش عند الاستلام':'حوالة بانتظار التحقق';
    $env=fn($k)=>$settings===null?getenv($k):($settings[$k]??'');
    $bot=$env('TELEGRAM_TOKEN');
    $chat=$env('TELEGRAM_CHAT_ID');
    if($bot && $chat){
        try{
            $response=$send("https://api.telegram.org/bot{$bot}/sendMessage",[
                'chat_id'=>$chat,'text'=>"طلب جديد رقم $id\nالإجمالي $amount\nالدفع $payment"
            ]);
            if(($response['ok']??false)===true)return 'telegram';
        }catch(Throwable $e){error_log('Telegram request failed');}
    }
    $token=$env('WA_TOKEN');
    $phone=$env('WA_PHONE_ID');
    $to=$env('WA_TO');
    $template=$env('WA_TEMPLATE');
    $version=$env('WA_VERSION')?:'v23.0';
    if(!$token && !$bot)return 'disabled';
    if(!$token || !$phone || !$to || !$template)return 'failed';
    try{
        $params=array_map(fn($text)=>['type'=>'text','text'=>(string)$text],[$id,$amount,$payment]);
        $response=$send("https://graph.facebook.com/$version/$phone/messages",[
            'messaging_product'=>'whatsapp','to'=>$to,'type'=>'template',
            'template'=>['name'=>$template,'language'=>['code'=>$env('WA_LANGUAGE')?:'ar'],
              'components'=>[['type'=>'body','parameters'=>$params]]]
        ],$token);
        return !empty($response['messages'][0]['id'])?'whatsapp':'failed';
    }catch(Throwable $e){return 'failed';}
}
