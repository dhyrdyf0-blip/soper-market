<?php
require 'commerce/services.php';
function guard($ok,$msg='invalid'){if(!$ok)throw new Exception($msg);}
$branch=['id'=>1,'latitude'=>31.9,'longitude'=>35.2,'fee'=>500,'km'=>200];
putenv('ROUTER_URL=http://127.0.0.1:8818');
$code=<<<'MOCK'
 $mock=stream_socket_server('tcp://127.0.0.1:8818');
 echo "ready\n";
 $client=stream_socket_accept($mock,10);
 if(!$client)exit(1);
 $path=fgets($client);
 while(trim(fgets($client))!==''){}
 $ok=str_contains($path,'/route/v1/driving/35.2,31.9;35.21,31.91?overview=false');
 fwrite($client,"HTTP/1.0 200 OK\r\nContent-Type: application/json\r\n\r\n".json_encode(['code'=>$ok?'Ok':'Invalid','routes'=>[['distance'=>3750]]]));
 fclose($client);exit;
MOCK;
$process=proc_open([PHP_BINARY,'-r',$code],[1=>['pipe','w']],$pipes);
guard(fgets($pipes[1])==="ready\n");
$result=routePrice($branch,31.91,35.21);
guard(proc_close($process)===0);
guard($result['meters']===3750&&$result['fee']===1250);
guard(routePrice($branch,31.91,35.21)===$result);
try{routePrice($branch,31.92,35.21);}catch(Exception $e){echo "route, cache and provider failure OK\n";exit;}
exit(1);
