export const languages={'en':'English','zh-CN':'简体中文','ru':'Русский','ja':'日本語','zh-TW':'繁體中文',fr:'Français',ko:'한국어',es:'Español'}
export const messages=Object.fromEntries(`overview|Overview|概览|Обзор|概要|概覽|Vue d’ensemble|개요|Resumen
terminal|Transfer|转账|Перевод|送信|轉帳|Transfert|전송|Enviar
txOrderId|Order ID|委托编号|Номер заявки|注文番号|委託編號|Nº d’ordre|주문 번호|N.º de orden
txOrderReview|Review order|预览委托|Проверить заявку|注文確認|預覽委託|Vérifier l’ordre|주문 확인|Revisar orden
txPlace|Place order|提交委托|Подать заявку|発注|送出委託|Passer l’ordre|주문 제출|Enviar orden
txLimitPrice|Limit price|委托价格|Лимитная цена|指値|委託價格|Cours limite|지정가|Precio límite
txOrderQty|Order quantity|委托数量|Количество|注文数量|委託數量|Quantité|주문 수량|Cantidad
txExecuted|Filled quantity|成交数量|Исполнено|約定数量|成交數量|Quantité exécutée|체결 수량|Cantidad ejecutada
txBids|Bids|买盘|Покупки|買い板|買盤|Achats|매수 호가|Compras
txAsks|Asks|卖盘|Продажи|売り板|賣盤|Ventes|매도 호가|Ventas
loadMetrics|Load all metrics|加载全部指标|Загрузить всё|すべての指標を取得|載入全部指標|Charger tous les indicateurs|모든 지표 불러오기|Cargar todos los indicadores
txLimit|Maximum|最大数量|Максимум|最大数量|最大數量|Maximum|최대 수량|Máximo
txReference|Select a quote to set the limit price.|点选盘口报价可填入委托价格。|Выберите котировку для лимитной цены.|気配値を選んで指値を入力できます。|點選報價可填入委託價格。|Sélectionnez un cours pour fixer la limite.|호가를 선택하여 지정가를 입력하세요.|Selecciona una cotización para fijar el precio límite.
partialRooms|Totals include only rooms loaded so far.|当前仅统计已加载的房间。|Итоги учитывают только загруженные комнаты.|読み込み済みのルームのみ集計しています。|目前僅統計已載入的房間。|Seules les salles déjà chargées sont comptabilisées.|현재까지 불러온 방만 집계합니다.|Los totales solo incluyen las salas ya cargadas.
txTrade|Trade|交易|Торги|取引|交易|Négocier|거래|Operar
transfer|Transfer|转账|Перевод|送信|轉帳|Transfert|전송|Enviar
buyNow|Buy|买入|Купить|買い|買入|Acheter|매수|Comprar
sellNow|Sell|卖出|Продать|売り|賣出|Vendre|매도|Vender
bidOrder|Limit buy|限价买入|Лимитная покупка|指値買い|限價買入|Achat à cours limité|지정가 매수|Compra limitada
askOrder|Limit sell|限价卖出|Лимитная продажа|指値売り|限價賣出|Vente à cours limité|지정가 매도|Venta limitada
txHome|My terminal|我的终端|Мой терминал|自分のターミナル|我的終端|Mon terminal|내 터미널|Mi terminal
txReceiver|Recipient|接收方|Получатель|宛先|接收方|Destinataire|받는 사람|Destino
txFree|Free capacity|可用容量|Свободно|空き容量|可用容量|Capacité libre|여유 공간|Espacio libre
txReview|Review details|核对明细|Проверить|内容を確認|核對明細|Vérifier|내역 확인|Revisar
txConfirm|Confirm once|确认执行一次|Подтвердить один раз|一度だけ実行|確認執行一次|Confirmer une fois|한 번 실행|Confirmar una vez
txCharge|Order fee|委托手续费|Комиссия|注文手数料|委託手續費|Frais d’ordre|주문 수수료|Comisión
txGross|Order value|委托金额|Сумма заявки|注文金額|委託金額|Montant de l’ordre|주문 금액|Importe de la orden
txSelect|Select one order to trade at its quoted price.|选择一笔对手委托，按该笔报价成交。|Выберите встречную заявку для сделки по указанной цене.|取引する相手の注文を1件選択してください。|選擇一筆對手委託，依該筆報價成交。|Choisissez un ordre pour négocier au prix indiqué.|호가를 선택하면 해당 주문 가격으로 거래합니다.|Selecciona una orden para operar a su precio.
txNoRooms|No active terminals on this shard.|本分片没有可用的终端。|На шарде нет активных терминалов.|このシャードには利用可能なターミナルがありません。|本分片沒有可用的終端。|Aucun terminal actif sur ce shard.|이 샤드에 사용 가능한 터미널이 없습니다.|No hay terminales activos en este shard.
txSample|Demo only. No resources or credits will move.|演示模式，不会转移资源或扣款。|Демо без перевода ресурсов и кредитов.|デモでは資源もクレジットも移動しません。|示範模式，不會轉移資源或扣款。|Démo sans transfert ni frais.|데모에서는 자원이나 크레딧이 이동하지 않습니다.|Demo sin transferencias ni gastos.
txSimulate|Simulate|模拟执行|Симуляция|シミュレート|模擬執行|Simuler|시뮬레이션|Simular
txSimulated|Simulation complete. Nothing was sent.|演示完成，没有提交到游戏。|Симуляция завершена без отправки.|デモ完了。送信していません。|示範完成，沒有提交到遊戲。|Simulation terminée sans envoi.|시뮬레이션 완료. 전송하지 않았습니다.|Simulación completada sin enviar nada.
txPermission|Confirmation sends a game command via user/console. The receipt uses Memory._sptV1 and GET user/memory.|确认后通过 user/console 执行游戏指令。回执存入 Memory._sptV1，通过 GET user/memory 读取。|Подтверждение отправит команду через user/console. Квитанция в Memory._sptV1 читается через GET user/memory.|確定後 user/console で実行し、Memory._sptV1 の結果を GET user/memory で確認します。|確認後透過 user/console 執行遊戲指令。回執存入 Memory._sptV1，透過 GET user/memory 讀取。|La confirmation utilise user/console. Reçu dans Memory._sptV1 via GET user/memory.|확인 시 user/console로 실행하고 GET user/memory로 Memory._sptV1 결과를 읽습니다.|Al confirmar se usa user/console. Se lee el recibo de Memory._sptV1 con GET user/memory.
txListingHint|Only the fee is charged now. The order can remain inactive until you have enough stock or credits.|挂单时只扣手续费。库存或余额不足时，订单可能暂不生效。|Сейчас взимается комиссия. Без средств или запасов заявка может быть неактивна.|今は手数料のみ引かれます。在庫や残高が不足すると注文は休止します。|掛單時只扣手續費。庫存或餘額不足時，訂單可能暫不生效。|Seuls les frais sont débités. L’ordre peut rester inactif si le solde ou le stock manque.|지금은 수수료만 차감됩니다. 재고나 잔액이 부족하면 주문이 비활성화될 수 있습니다.|Solo se cobra la comisión. La orden puede quedar inactiva sin saldo o existencias.
txWaiting|Checking receipt…|正在核对回执…|Проверка квитанции…|結果を確認中…|正在核對回執…|Vérification du reçu…|결과 확인 중…|Verificando recibo…
txExpired|Preview expired|预览已过期|Проверка устарела|確認期限切れ|預覽已過期|Aperçu expiré|미리보기 만료|Vista previa caducada
txRejected|Game rejected the action|游戏未执行本次操作|Действие отклонено|ゲームが操作を拒否しました|遊戲未執行本次操作|Action refusée par le jeu|게임에서 거부됨|Acción rechazada por el juego
txConfirmed|Matched a game record|已核对游戏记录|Запись найдена|ゲームの記録と一致|已核對遊戲記錄|Opération vérifiée|게임 기록 확인됨|Registro verificado
txFilled|Transferred|实际数量|Объём|実際の数量|實際數量|Quantité réelle|실제 수량|Cantidad real
txAccepted|Command accepted. Check the game before repeating.|指令已受理，结果尚未核实。请先在游戏中核对，避免重复操作。|Команда принята. Перед повтором проверьте игру.|指令は受理されました。再実行前にゲームで確認してください。|指令已受理，結果尚未核實。請先在遊戲中核對，避免重複操作。|Commande acceptée. Vérifiez dans le jeu avant de réessayer.|명령 접수됨. 반복 전에 게임을 확인하세요.|Comando aceptado. Comprueba el juego antes de repetir.
txUnknown|Result unknown. Check the game before repeating.|暂时无法确认结果。请先在游戏中核对，避免重复提交。|Результат неизвестен. Проверьте игру перед повтором.|結果は不明です。再実行前にゲームで確認してください。|暫時無法確認結果。請先在遊戲中核對，避免重複提交。|Résultat inconnu. Vérifiez le jeu avant de réessayer.|결과 불명. 다시 시도하기 전에 게임을 확인하세요.|Resultado desconocido. Verifica el juego antes de repetir.
txCheck|Checking routes…|正在检查连通性…|Проверка связи…|接続を確認中…|正在檢查連通性…|Vérification des liaisons…|연결 확인 중…|Comprobando rutas…
txReachable|Connected|已连通|Есть связь|接続可能|已連通|Connectés|연결됨|Conectados
txCheckHint|Read-only console check for one tick. Unmarked rooms are unchecked.|通过控制台只读查询，结果仅代表检测时的 tick。无标记表示未检测。|Запрос в консоли только для чтения на один тик. Без отметки — не проверено.|コンソールで読み取り専用の確認を行います。結果はその tick のみ有効で、無印は未確認です。|透過主控台唯讀查詢，結果僅代表檢測時的 tick。無標記表示未檢測。|Lecture seule via la console pour un tick. Les salles sans icône ne sont pas vérifiées.|콘솔 읽기 전용 조회입니다. 결과는 해당 틱에만 유효하며 표시가 없으면 미확인입니다.|Consulta de solo lectura en la consola para un tick. Las salas sin icono no se han comprobado.
txCheckFailed|No route result. Check console access and try again.|未收到连通性结果，请检查控制台权限后重试。|Нет ответа. Проверьте доступ к консоли.|結果がありません。コンソール権限を確認してください。|未收到連通性結果，請檢查主控台權限後重試。|Aucun résultat. Vérifiez les droits de la console.|응답이 없습니다. 콘솔 권한을 확인하세요.|Sin respuesta. Comprueba los permisos de la consola.
txReroute|Choose another terminal or destination and review again. No automatic retry.|请换一个终端或目标房间后重新预览。不会自动重试。|Выберите другой терминал или цель и проверьте снова. Автоповтора нет.|別のターミナルか宛先を選んで再確認してください。自動再試行はしません。|請更換終端或目標房間後重新預覽。不會自動重試。|Changez de terminal ou de destination puis vérifiez à nouveau. Aucun nouvel essai automatique.|다른 터미널이나 목적지를 선택하고 다시 확인하세요. 자동 재시도는 없습니다.|Cambia de terminal o destino y revisa de nuevo. No se reintentará automáticamente.
txPath|No terminal connection this tick.|此 tick 终端之间未连通。|Нет связи между терминалами.|この tick は接続できません。|此 tick 終端之間未連通。|Terminaux non connectés ce tick.|이번 틱에 터미널 연결 없음.|Sin conexión este tick.
txBusy|Another request is in progress.|另一笔操作正在处理中。|Другая операция выполняется.|別の操作を処理中です。|另一筆操作正在處理中。|Opération en cours.|다른 작업 처리 중.|Operación en curso.
txChanged|Details changed. Refresh and review again.|订单、终端或房间归属有变化，请刷新后重新核对。|Данные изменились. Обновите и проверьте.|情報が変わりました。更新して再確認してください。|訂單、終端或房間歸屬有變化，請重新整理後核對。|Les données ont changé. Actualisez et vérifiez.|내용이 바뀌었습니다. 새로고침 후 확인하세요.|Los datos cambiaron. Actualiza y revisa.
txTerminal|Terminal unavailable or owner changed.|终端不可用或房间归属已变化。|Терминал недоступен или сменил владельца.|ターミナルが無効か所有者が変わりました。|終端不可用或房間歸屬已變更。|Terminal indisponible ou autre propriétaire.|터미널 사용 불가 또는 소유자 변경.|Terminal inactivo o con otro dueño.
txSame|Choose a different destination.|接收房间不能是发出房间。|Выберите другую комнату.|別の部屋を選んでください。|接收房間不能是發出房間。|Choisissez une autre pièce.|다른 방을 선택하세요.|Elige otra sala.
txFull|Insufficient terminal space.|接收终端可用容量不足。|Недостаточно места.|空き容量が不足しています。|接收終端空間不足。|Espace insuffisant.|터미널 공간 부족.|Espacio insuficiente.
txCooling|Terminal is cooling down.|终端正在冷却。|Терминал остывает.|ターミナルのクールダウン中です。|終端正在冷卻。|Terminal en recharge.|터미널 대기 시간 중.|Terminal en enfriamiento.
txStock|Quantity exceeds available units.|数量超过可用量。|Недостаточно ресурсов.|利用可能な数量を超えています。|數量超過可用量。|Quantité indisponible.|가용 수량 초과.|Cantidad no disponible.
txEnergy|Insufficient energy including freight.|终端能量不足以支付本单及运费。|Не хватает энергии с учётом доставки.|送料を含むエネルギーが不足しています。|終端能量不足以支付本單及運費。|Énergie insuffisante avec le transport.|운송비 포함 에너지 부족.|Energía insuficiente con el envío.
txCredits|Insufficient credits.|账户余额不足。|Недостаточно кредитов.|残高不足です。|帳戶餘額不足。|Solde insuffisant.|크레딧 부족.|Saldo insuficiente.
conflicts|PvP rankings|PvP 排名|Рейтинг PvP|PvPランキング|PvP 排行榜|Classement PvP|PvP 순위|Clasificación PvP
market|Financial statistics|财务统计|Финансы|財務統計|財務統計|Finances|재무 통계|Finanzas
quotes|Market|市场|Рынок|マーケット|市場|Marché|시장|Mercado
marketColor|Market colors|行情涨跌颜色|Цвета рынка|相場の配色|行情漲跌顏色|Couleurs du marché|시세 색상|Colores del mercado
marketWatch|Quotes|物资行情|Котировки|相場一覧|物資行情|Cours|시세|Cotizaciones
recommend|Recommended sales|推荐出售的物资|Рекомендации к продаже|売却候補|推薦出售的物資|Ventes conseillées|추천 판매 자원|Ventas recomendadas
avgDay|Daily average|日均成交价|Средняя за день|日次平均|日均成交價|Moyenne du jour|일평균|Media diaria
movePct|Change|涨跌幅|Изменение|騰落率|漲跌幅|Variation|등락률|Variación
refPrice|Index price|参考价|Индекс|参考価格|參考價|Prix de référence|기준가|Precio de referencia
buyers|Buy orders|买单数|Покупка|買い注文数|買單數|Ordres d’achat|매수 주문|Órdenes de compra
sellers|Sell orders|卖单数|Продажа|売り注文数|賣單數|Ordres de vente|매도 주문|Órdenes de venta
bid|Best bid|买一价|Лучшая покупка|最良買気配|最佳買價|Meilleur achat|최우선 매수호가|Mejor compra
ask|Best ask|卖一价|Лучшая продажа|最良売気配|最佳賣價|Meilleure vente|최우선 매도호가|Mejor venta
histHigh|High|区间高点|Максимум|高値|區間高點|Haut|고가|Máximo
histLow|Low|区间低点|Минимум|安値|區間低點|Bas|저가|Mínimo
tradeVol|Volume|成交量|Объём|出来高|成交量|Volume|거래량|Volumen
demand|Total bid size|委买总量|Объём покупок|買い注文総量|委買總量|Volume à l’achat|총 매수 잔량|Volumen de compra
supply|Total ask size|委卖总量|Объём продаж|売り注文総量|委賣總量|Volume à la vente|총 매도 잔량|Volumen de venta
orderbook|Order book|盘口|Стакан|板情報|委託簿|Carnet d’ordres|호가창|Libro de órdenes
historyWindow|Last 15 days · Daily average and volume|近 15 天 · 日均成交价与成交量|15 дней · Средняя цена и объём|直近15日 · 日次平均と出来高|近 15 天 · 日均成交價與成交量|15 derniers jours · Moyenne et volume quotidiens|최근 15일 · 일평균 가격 및 거래량|Últimos 15 días · Media diaria y volumen
loadedBooks|Order books loaded|已读盘口|Стаканы загружены|取得済み注文板|已讀盤口|Carnets chargés|불러온 호가창|Libros cargados
quoteGuide|Books and history load in the background. Prices and availability can change. The table compares daily averages over up to 15 trading days.|后台按额度逐步读取每种资源的盘口和历史。表格高低点取最近 15 个有成交记录的日均价，实际下单前请核对最新挂单。|Заявки и история загружаются в фоне. Таблица сравнивает средние цены за 15 торговых дней.|板と履歴を順次取得。表の高値・安値は直近15取引日の日次平均から算出。|後臺按額度逐步讀取每種資源的盤口和歷史。表格高低點取最近 15 個有成交記錄的日均價，實際下單前請核對最新掛單。|Les carnets et l’historique se chargent en arrière-plan. Les prix et les quantités peuvent changer. Les moyennes couvrent jusqu’à 15 jours de cotation.|호가와 내역을 백그라운드에서 불러옵니다. 가격과 수량은 변동될 수 있습니다. 표에는 최대 15거래일의 일평균 가격이 표시됩니다.|Los libros y el historial se cargan en segundo plano. Los precios y la disponibilidad pueden variar. Se comparan hasta 15 días de negociación.
previousAsset|Previous resource|上一种物资|Предыдущий ресурс|前の資源|上一種物資|Ressource précédente|이전 자원|Recurso anterior
nextAsset|Next resource|下一种物资|Следующий ресурс|次の資源|下一種物資|Ressource suivante|다음 자원|Recurso siguiente
playTape|Start rotation|开始轮播|Запустить показ|自動切替を開始|開始輪播|Démarrer le défilement|자동 순환 시작|Iniciar carrusel
pauseTape|Pause rotation|暂停轮播|Остановить показ|自動切替を停止|暫停輪播|Suspendre le défilement|자동 순환 일시 정지|Pausar carrusel
historyCount|History|历史|История|履歴|歷史|Historique|기록|Historial
pauseFeed|Pause loading|暂停采集|Пауза|取得を停止|暫停採集|Suspendre le chargement|불러오기 일시 정지|Pausar carga
resumeFeed|Resume loading|继续采集|Продолжить|取得を再開|繼續採集|Reprendre le chargement|다시 불러오기|Reanudar carga
nextRead|Next request in|下次请求|До запроса|次の取得|下次請求|Prochaine requête dans|다음 요청까지|Próxima solicitud en
dailyLine|Daily average|日均走势|Средняя|日次平均|日均走勢|Moyenne quotidienne|일평균|Media diaria
weekK|Weekly candles|周 K|Неделя|週足|週 K|Bougies hebdo|주봉|Velas semanales
dayK|Daily candles|日 K|День|日足|日 K|Bougies par jour|일봉|Velas diarias
intraday|Samples|分时采样|Замеры|時系列|分時取樣|Échantillons|표본|Muestras
sampleCount|Samples|采样数|Замеры|標本数|取樣數|Échantillons|표본 수|Muestras
overlay|Price overlay|主图指标|Индикатор цены|主指標|主圖指標|Superposition|가격 오버레이|Superposición
study|Technical indicator|副图指标|Индикатор|補助指標|副圖指標|Indicateur technique|기술 지표|Indicador técnico
none|None|无|Нет|なし|無|Aucun|없음|Ninguno
midNote|Local bid/ask midpoint samples. No trade volume. One sample gives a flat candle.|本机最优买卖价中点采样，无成交量。单次采样显示为横线。|Замеры середины спреда без объёма. Одна точка даёт плоскую свечу.|板の仲値を端末で記録。出来高なし。1点は横線になります。|本機最優買賣價中點取樣，無成交量。單次取樣顯示為橫線。|Milieux des fourchettes locales, sans volume. Un échantillon donne une bougie plate.|로컬 매수·매도 중간가 표본입니다. 거래량은 없으며 표본이 하나면 봉이 평평합니다.|Puntos medios locales de compra y venta, sin volumen. Una muestra da una vela plana.
weekNote|Weekly OHLC from daily average prices, starting Monday UTC.|周 K 取每周日均成交价的开、高、低、收，按 UTC 周一分组。|Свечи из средних дневных цен, с понедельника UTC.|日次平均から週足を集計。UTC月曜始まり。|周 K 取每週日均成交價的開、高、低、收，按 UTC 週一分組。|Bougies hebdomadaires issues des moyennes quotidiennes, à partir du lundi UTC.|일평균 가격으로 계산한 주봉입니다. 월요일 UTC 기준입니다.|Velas semanales a partir de medias diarias desde el lunes UTC.
dayNote|Daily averages. Hover for prices, click to pin or use the arrow keys.|日均成交价。悬停查看价格，点击固定，左右键切换。|Средние цены за день. Наведите для просмотра, нажмите для фиксации или используйте стрелки.|日次の平均取引価格。カーソルを合わせて価格を表示し、クリックで固定、左右キーで移動。|日均成交價。懸停檢視價格，點選固定，左右鍵切換。|Moyennes quotidiennes. Survolez pour lire le prix, cliquez pour le fixer ou utilisez les flèches.|일평균 가격입니다. 마우스를 올려 확인하고 클릭으로 고정하거나 방향키를 사용하세요.|Medias diarias. Pasa el ratón para ver el precio, haz clic para fijarlo o usa las flechas.
warmup|Short history. Indicators are warming up.|历史较短，指标预热中。|Короткая история. Индикаторы прогреваются.|履歴が短く、指標は初期値です。|歷史較短，指標預熱中。|Historique court. Indicateurs en cours de calcul.|기록이 짧아 지표 계산에 더 많은 자료가 필요합니다.|Historial breve. Los indicadores necesitan más datos.
awaitSamples|Waiting for a two-sided order book.|等待读取同时有买单和卖单的盘口。|Ожидаются заявки обеих сторон.|売りと買いの板を待っています。|等待讀取同時有買單和賣單的盤口。|En attente d’ordres des deux côtés.|매수·매도 호가를 기다리는 중입니다.|Esperando órdenes de compra y venta.
noSales|No positive opportunities in loaded bids.|已读取的买单里暂未发现有正收益的机会。|Нет выгодных заявок.|取得済みの買い注文には売却候補がありません。|已讀取的買單裡暫未發現有正收益的機會。|Aucune offre chargée n’est rentable.|불러온 매수 주문 중 수익이 나는 주문이 없습니다.|Ninguna oferta de compra cargada resulta rentable.
needHome|Sync an overview with an active terminal for estimates.|同步带有可用 Terminal 的概览后可估算。|Для расчёта обновите обзор с терминалом.|稼働中のターミナルを含む概要を同期してください。|同步帶有可用 Terminal 的概覽後可估算。|Actualisez la vue d’ensemble avec un terminal actif pour obtenir des estimations.|활성 터미널이 있는 개요를 동기화하면 예상 수익을 볼 수 있습니다.|Sincroniza el resumen con una terminal activa para ver las estimaciones.
sellGuide|Loaded bids only · up to 1,000 units. Deducts freight and indexed inputs or the raw material’s index price. Check reserves before selling.|仅比较已读取的买单，每批最多 1,000 单位。扣除运费和按参考价估算的原料成本，原料直接出售则与参考价比较。出售前请核对储备。|До 1 000 единиц из загруженных заявок. Учтены доставка и стоимость сырья по индексу. Проверьте резервы.|取得済みの注文で最大1,000単位。送料と原料参考額を控除。売却前に在庫を確認してください。|僅比較已讀取的買單，每批最多 1,000 單位。扣除運費和按參考價估算的原料成本，原料直接出售則與參考價比較。出售前請核對儲備。|Offres chargées uniquement, 1 000 unités au plus. Le transport et la valeur de référence des intrants ou de la matière brute sont déduits. Vérifiez vos réserves.|불러온 매수 주문만 최대 1,000개까지 계산합니다. 운송비와 원료 기준가를 차감합니다. 판매 전에 비축량을 확인하세요.|Solo ofertas cargadas, hasta 1.000 unidades. Se descuentan el transporte y el coste de referencia de los insumos o la materia prima. Comprueba tus reservas.
inStock|In stock|有库存|В наличии|在庫あり|有庫存|En stock|재고 있음|En stock
toProduce|Needs stock|需备货|Нужен запас|在庫不足|需備貨|À produire|생산 필요|Por producir
estimatedEdge|Est. spread|预计差额|Разница|推定差額|預計差額|Marge estimée|예상 차익|Margen estimado
materials|Input cost|原料估值|Сырьё|原料費|原料估值|Coût des intrants|재료비|Coste de insumos
quoteReadAt|Book as of|盘口时间|Время заявок|板の取得時刻|盤口時間|Carnet à|호가 기준 시각|Libro a las
quoteQty|Quantity|数量|Количество|数量|數量|Quantité|수량|Cantidad
freightCost|Freight|运费|Доставка|送料|運費|Transport|운송비|Transporte
quoteRoute|Route|运输路线|Маршрут|輸送経路|運輸路線|Trajet|운송 경로|Ruta
statsUnavailable|History unavailable|暂无历史数据|История недоступна|履歴なし|暫無歷史資料|Historique indisponible|기록을 사용할 수 없습니다|Historial no disponible
settings|Settings|设置|Настройки|設定|設定|Paramètres|설정|Ajustes
personalize|Personalization|个性化|Персонализация|パーソナライズ|個人化|Personnalisation|개인 설정|Personalización
backToApp|Back to app|返回应用|Назад в приложение|アプリに戻る|返回應用程式|Retour à l’application|앱으로 돌아가기|Volver a la aplicación
general|General|常规|Общие|一般|一般|Général|일반|General
notifications|Messages & notifications|私信与通知|Сообщения и уведомления|メッセージと通知|私訊與通知|Messages et notifications|메시지 및 알림|Mensajes y notificaciones
searchSettings|Search settings|搜索设置|Поиск настроек|設定を検索|搜尋設定|Rechercher un réglage|설정 검색|Buscar ajustes
generalHint|Choose the language, workspace and desktop behavior.|设置应用语言、工作区和窗口行为。|Язык, рабочая область и поведение окна.|言語、ワークスペース、ウィンドウの動作を設定します。|設定語言、工作區和視窗行為。|Choisissez la langue, l’espace de travail et le comportement de la fenêtre.|언어, 작업 공간, 창 동작을 설정하세요.|Elige el idioma, el espacio de trabajo y el comportamiento de la ventana.
system|System|跟随系统|Системная|システム|跟隨系統|Système|시스템|Sistema
dark|Dark|深色|Тёмная|ダーク|深色|Sombre|어둡게|Oscuro
light|Light|浅色|Светлая|ライト|淺色|Clair|밝게|Claro
theme|Appearance|外观|Оформление|外観|外觀|Apparence|모양|Apariencia
language|Language|语言|Язык|言語|語言|Langue|언어|Idioma
font|Font family|界面字体|Шрифт|フォント|介面字型|Police|글꼴|Fuente
custom|Choose a font installed on this device.|选择这台电脑上已安装的字体。|Выберите установленный шрифт.|このデバイスのフォントを選択します。|選擇這臺電腦上已安裝的字型。|Choisissez une police installée sur cet appareil.|이 기기에 설치된 글꼴을 선택하세요.|Elige una fuente instalada en este equipo.
systemFont|System default|系统默认|Системный шрифт|システム標準|系統預設|Police système|시스템 기본값|Predeterminada
fontSearch|Search fonts|搜索字体名称|Найти шрифт|フォントを検索|搜尋字型名稱|Rechercher une police|글꼴 검색|Buscar fuentes
noFonts|No matching fonts|未找到匹配的字体|Шрифты не найдены|該当するフォントがありません|未找到匹配的字型|Aucune police trouvée|일치하는 글꼴 없음|Sin coincidencias
fontError|Could not load the font list.|无法读取字体列表。|Не удалось загрузить шрифты.|フォント一覧を取得できませんでした。|無法讀取字型列表。|Liste des polices indisponible.|글꼴 목록을 불러올 수 없습니다.|No se pudo cargar la lista de fuentes.
size|Text scale|界面缩放|Масштаб|表示倍率|介面縮放|Taille du texte|텍스트 배율|Escala de texto
mapRendering|Map rendering|地图渲染|Отрисовка карты|マップ描画|地圖渲染|Rendu de la carte|지도 렌더링|Renderizado del mapa
mapCache|Map cache|地图缓存|Кэш карты|マップキャッシュ|地圖快取|Cache de la carte|지도 캐시|Caché del mapa
mapLifetime|Cache lifetime|缓存有效期|Срок действия кэша|キャッシュの有効期間|快取有效期|Durée de validité du cache|캐시 유효 기간|Duración de la caché
mapCacheHint|Reuse map data on this device. Force refresh on the world map invalidates the current shard and reloads nearby sectors first.|在本机复用已加载的地图数据。点击世界地图的强制刷新按钮，当前分片的缓存会失效，优先更新视野附近的区块。|Карта хранится на этом устройстве. Принудительное обновление сбрасывает кэш текущего шарда и сначала загружает ближайшие секторы.|この端末で地図データを再利用します。ワールドマップの強制更新で現在のシャードのキャッシュを無効にし、周辺のセクターから読み込みます。|在本機重用已載入的地圖資料。在世界地圖強制重新整理會使目前分片的快取失效，優先更新視野附近的區塊。|Réutilisez les données sur cet appareil. L’actualisation forcée invalide le cache du shard actuel et recharge les secteurs proches en premier.|이 기기에서 지도 데이터를 재사용합니다. 강제 새로 고침 시 현재 샤드의 캐시를 무효화하고 주변 구역부터 불러옵니다.|Reutiliza datos en este dispositivo. La actualización forzada invalida la caché del shard actual y carga primero los sectores cercanos.
cacheTerrain|Sector terrain|区块地形|Рельеф секторов|セクターの地形|區塊地形|Terrain des secteurs|구역 지형|Terreno de los sectores
cacheMinerals|Minerals and sources|矿点与能量源|Минералы и источники|鉱床とエネルギー源|礦點與能量源|Minéraux et sources|광물과 에너지원|Minerales y fuentes
cacheBuildings|Player structures|玩家建筑|Постройки игроков|プレイヤーの建造物|玩家建築|Structures des joueurs|플레이어 건물|Estructuras de jugadores
cacheBuildingsHint|Only identified structures are cached. Live data takes priority.|仅缓存能确认类型的建筑。收到实时布局后，地图会优先显示最新数据。|Сохраняются только распознанные постройки. Приоритет у данных в реальном времени.|識別できた建造物のみ保存します。ライブデータを優先して表示します。|只快取可確認類型的建築。收到即時佈局後優先顯示最新資料。|Seules les structures identifiées sont conservées. Les données en direct sont prioritaires.|식별된 건물만 저장합니다. 실시간 정보가 우선 표시됩니다.|Solo se guardan estructuras identificadas. Los datos en vivo tienen prioridad.
cacheStrongholds|NPC strongholds|NPC 堡垒|Крепости NPC|NPC の要塞|NPC 堡壘|Forteresses PNJ|NPC 요새|Fortalezas de PNJ
cacheCreeps|Player creeps|玩家 Creep|Крипы игроков|プレイヤーのクリープ|玩家 Creep|Creeps des joueurs|플레이어 크립|Creeps de jugadores
cacheLiveHint|Visible rooms use live positions at 45% zoom or higher. Moving units are never saved to disk.|地图放大到 45% 后，视野内的单位位置随实时数据更新，移动单位不会写入本地缓存。|При масштабе от 45 % позиции в видимых комнатах обновляются в реальном времени. Подвижные юниты не сохраняются на диск.|倍率 45% 以上で表示中のルームの位置をライブ更新します。移動ユニットは保存しません。|地圖放大至 45% 後，視野內的單位位置即時更新，移動單位不會寫入本機快取。|Dès 45 % de zoom, les positions sont actualisées en direct dans les salles visibles. Les unités mobiles ne sont pas enregistrées.|확대율 45% 이상에서 보이는 방의 위치가 실시간 갱신됩니다. 이동 유닛은 저장하지 않습니다.|A partir del 45 % de zoom, las posiciones se actualizan en vivo en las salas visibles. Las unidades móviles no se guardan.
everyTick|Every tick|每回合更新|Каждый тик|毎ティック|每回合更新|À chaque tick|매 틱|Cada tick
forceMap|Force refresh map|强制刷新地图|Обновить карту принудительно|マップを強制更新|強制重新整理地圖|Forcer l’actualisation de la carte|지도 강제 새로 고침|Forzar actualización del mapa
render_performance|Performance|性能|Производительность|パフォーマンス|效能|Performances|성능|Rendimiento
render_standard|Standard|标准|Стандарт|標準|標準|Standard|표준|Estándar
render_quality|Quality|质量|Качество|画質|品質|Qualité|품질|Calidad
mapRenderingHint|Performance reduces GPU load in rooms and on the world map. Quality draws finer detail.|性能模式降低房间预览和世界地图的显卡负载，质量模式让地图细节更清晰。|Режим производительности снижает нагрузку на видеокарту в комнатах и на карте мира. Режим качества улучшает детализацию.|パフォーマンス優先でルームとワールドマップの GPU 負荷を抑え、画質優先で細部を鮮明に表示します。|效能模式可降低房間預覽和世界地圖的顯示卡負載，品質模式讓地圖細節更清晰。|Le mode Performances allège la charge du GPU pour les salles et la carte du monde. Le mode Qualité affine les détails.|성능 모드는 방과 세계 지도의 GPU 부하를 줄이고, 품질 모드는 세부 묘사를 선명하게 합니다.|El modo Rendimiento reduce la carga de la GPU en las salas y el mapa mundial. El modo Calidad mejora el detalle.
defaultShard|Automatically select the first shard with an owned room, or choose a shard.|自动选择第一个拥有主房的分片，也可手动指定。|Автоматически выбрать первый шард с владениями или указать вручную.|所有部屋のある最初のシャードを自動選択、または手動で指定します。|自動選用第一個擁有主房的分片，或手動指定。|Sélection automatique du premier shard avec une salle contrôlée ou choix manuel.|소유한 방이 있는 첫 샤드를 자동 선택하거나 직접 지정합니다.|Elige automáticamente el primer shard con una sala propia o selecciona uno.
autoShard|Automatic|自动|Авто|自動|自動|Automatique|자동|Automático
shard|Shard|分片|Шард|シャード|分片|Shard|샤드|Shard
account|Account|账号|Аккаунт|アカウント|帳號|Compte|계정|Cuenta
signout|Sign out|退出登录|Выйти|ログアウト|登出|Déconnexion|로그아웃|Cerrar sesión
connect|Connect account|连接账号|Подключить аккаунт|アカウントを接続|連線帳號|Se connecter|계정 연결|Conectar cuenta
tag|Connect to Screeps|连接 Screeps|Ваша панель Screeps World|Screeps World ダッシュボード|連線 Screeps|Connexion à Screeps|Screeps에 연결|Conectar a Screeps
guide|Create a dedicated auth token on Screeps to connect your account.|在 Screeps 官网创建专用授权令牌，连接你的游戏账号。|Создайте отдельный токен в Screeps для подключения аккаунта.|Screeps 公式サイトで専用の認証トークンを作成します。|在 Screeps 官網建立專用授權權杖，連線你的遊戲帳號。|Créez un jeton dédié sur Screeps pour connecter votre compte.|계정을 연결하려면 Screeps에서 전용 인증 토큰을 만드세요.|Crea un token específico en Screeps para conectar tu cuenta.
getToken|Get token|获取令牌|Создать токен в Screeps|公式サイトでトークンを作成|取得權杖|Obtenir un jeton|토큰 받기|Obtener token
pasteToken|Paste your token|粘贴授权令牌|Вставьте токен|トークンを貼り付け|貼上授權權杖|Collez votre jeton|토큰 붙여넣기|Pega tu token
token|Auth token|授权令牌|Токен|認証トークン|授權權杖|Jeton d’accès|인증 토큰|Token de acceso
preview|Explore sample data|查看示例数据|Пример данных|サンプルを見る|查看示範資料|Essayer la démo|예제 데이터 보기|Ver datos de ejemplo
demo|Demo|演示数据|Демо|デモ|示範資料|Démo|데모|Demostración
refresh|Refresh|刷新|Обновить|更新|重新整理|Actualiser|새로 고침|Actualizar
local|Local time|本地时间|Местное время|現地時間|本地時間|Heure locale|현지 시각|Hora local
back|Back|返回|Назад|戻る|返回|Retour|뒤로|Volver
apply|Apply|应用|Применить|適用|套用|Appliquer|적용|Aplicar
network|Could not reach Screeps. Check your connection.|无法连接 Screeps，请检查网络。|Нет связи с Screeps.|Screeps に接続できません。|無法連線 Screeps，請檢查網路。|Screeps est inaccessible. Vérifiez votre connexion.|Screeps에 연결할 수 없습니다. 네트워크 연결을 확인하세요.|No se pudo acceder a Screeps. Comprueba tu conexión.
limited|API rate limit reached. Try again later.|接口限流，请稍后重试。|Лимит запросов. Повторите позже.|リクエスト上限に達しました。|介面限流，請稍後重試。|Limite de requêtes atteinte. Réessayez plus tard.|API 요청 한도에 도달했습니다. 나중에 다시 시도하세요.|Se alcanzó el límite de la API. Inténtalo más tarde.
invalid|Check the input format.|请检查输入格式。|Проверьте формат.|入力形式を確認してください。|請檢查輸入格式。|Vérifiez le format de saisie.|입력 형식을 확인하세요.|Comprueba el formato de entrada.
incomplete|Incomplete snapshot. Retry after the period changes.|快照不完整，请稍后重试。|Неполные данные. Повторите позже.|データが不完全です。再試行してください。|快照不完整，請稍後重試。|Instantané incomplet. Réessayez à la période suivante.|불완전한 스냅샷입니다. 다음 기간에 다시 시도하세요.|Captura incompleta. Vuelve a intentarlo en el siguiente periodo.
unavailable|Data unavailable. Check your token permissions.|数据不可用，请检查令牌权限。|Нет данных. Проверьте права токена.|データがありません。権限を確認してください。|資料不可用，請檢查權杖許可權。|Données indisponibles. Vérifiez les droits du jeton.|데이터를 사용할 수 없습니다. 토큰 권한을 확인하세요.|Datos no disponibles. Comprueba los permisos del token.
denied|Invalid token or missing permission.|令牌无效或权限不足。|Неверный токен или нет доступа.|トークンまたは権限を確認してください。|權杖無效或許可權不足。|Jeton incorrect ou droits insuffisants.|토큰이 잘못되었거나 권한이 부족합니다.|Token no válido o sin permiso.
loading|Updating|正在同步|Обновление|同期中|正在同步|Actualisation|업데이트 중|Actualizando
discoveryFailed|Map ownership unavailable. Only verified home rooms are included.|暂时无法读取地图归属，当前仅统计已核验的主房。|Данные карты недоступны. Учтены только подтверждённые свои комнаты.|マップ情報を取得できません。確認済みの所有部屋のみ集計しています。|暫時無法讀取地圖歸屬，當前僅統計已核驗的主房。|Propriétaires indisponibles. Seules les salles contrôlées vérifiées sont incluses.|소유 정보를 확인할 수 없어 검증된 기지만 포함합니다.|No hay datos de propiedad. Solo se incluyen salas propias verificadas.
redGain|Red up|红涨|Рост красным|上昇は赤|紅漲|Rouge en hausse|빨강 상승|Rojo al alza
redLoss|Red down|红跌|Спад красным|下落は赤|紅跌|Rouge en baisse|빨강 하락|Rojo a la baja
greenGain|Green up|绿涨|Рост зелёным|上昇は緑|綠漲|Vert en hausse|초록 상승|Verde al alza
greenLoss|Green down|绿跌|Спад зелёным|下落は緑|綠跌|Vert en baisse|초록 하락|Verde a la baja
localHistory|Local history|本地历史记录|Локальная история|ローカル履歴|本地歷史記錄|Historique local|로컬 기록|Historial local
ledgerRetention|Ledger retention|账单保留时间|Срок хранения операций|取引履歴の保存期間|帳單保留時間|Conservation du registre|거래 내역 보관|Conservar transacciones
quoteRetention|Market retention|市场行情保留时间|Срок хранения котировок|相場の保存期間|市場行情保留時間|Conservation des cours|시세 보관|Conservar cotizaciones
ledgerHint|Transactions and prices used for cost estimates.|保留交易流水及核算成本所需的价格。|Операции и цены для расчёта затрат.|取引明細と原価計算に必要な価格を保存します。|保留交易流水及核算成本所需的價格。|Transactions et prix utilisés pour estimer les coûts.|비용 계산에 사용하는 거래 내역과 가격입니다.|Transacciones y precios para estimar costes.
quoteHint|Daily averages, sampled prices and the latest order book.|保留日均价、盘口中点采样和最新买卖盘。|Средние цены, замеры и последний стакан.|日次平均、仲値のサンプル、直近の注文板を保存します。|保留日均價、盤口中點取樣和最新買賣盤。|Moyennes quotidiennes, prix relevés et dernier carnet.|일평균 가격, 가격 표본 및 최신 호가창입니다.|Medias diarias, muestras de precios y último libro.
historyHint|Archives stay on this device after sign-out. Changes apply immediately. Shorter periods trim older records. Snapshot only clears that archive.|历史记录仅保存在本机，退出登录后仍保留。更改立即生效。缩短期限会清理较早记录，选「仅快照」会清除对应归档。|Архивы остаются на устройстве после выхода. Сокращение срока удалит старые записи. «Только снимок» сразу очищает архив.|履歴はログアウト後も端末に残ります。保存期間を短くすると古い記録が削除され、「スナップショットのみ」で該当の履歴を消去します。|歷史記錄僅儲存在本機，退出登入後仍保留。變更立即生效。縮短期限會清理較早記錄，選「僅快照」會清除對應歸檔。|Les archives restent sur cet appareil après déconnexion. Réduire la durée efface les anciennes données. Le mode instantané seul efface l’archive.|로그아웃 후에도 이 기기에 남습니다. 보관 기간을 줄이면 오래된 기록이 삭제됩니다. 스냅샷만 선택하면 해당 기록이 삭제됩니다.|Los archivos permanecen tras desconectar. Reducir el periodo borra datos antiguos. El modo de solo captura elimina el archivo.
snapshotOnly|Snapshot only|仅快照|Только снимок|スナップショットのみ|僅快照|Instantané seul|스냅샷만|Solo captura
forever|Forever|永久保留|Бессрочно|無期限|永久保留|Indéfiniment|영구 보관|Siempre
all|All|全部|Все|すべて|全部|Tout|전체|Todo
empty|No records|暂无记录|Нет данных|データなし|暫無記錄|Aucune donnée|기록 없음|Sin registros
emptyShard|No owned rooms on this shard. Try another shard or explore the conflict radar.|这个分片没有主房，可以切换分片或查看战区。|Нет своих комнат. Смените шард или откройте сражения.|所有する部屋がありません。別のシャードを選択してください。|這個分片沒有主房，可以切換分片或檢視戰區。|Aucune salle contrôlée. Changez de shard ou consultez le classement PvP.|소유한 방이 없습니다. 다른 샤드나 PvP 순위를 살펴보세요.|No tienes salas en este shard. Prueba otro o consulta la clasificación PvP.
rock|Wall|地形墙|Скала|地形の壁|地形牆|Mur|벽|Muro
swamp|Swamp|沼泽|Болото|沼地|沼澤|Marais|늪|Pantano
plain|Plain|平地|Равнина|平地|平地|Plaine|평지|Llanura
unknownGround|Terrain unavailable|地形数据不可用|Рельеф недоступен|地形データなし|地形資料不可用|Terrain indisponible|지형 정보 없음|Terreno no disponible
live|Open room|进入房间|Открыть комнату|部屋を開く|進入房間|Ouvrir la salle|방 열기|Abrir sala
rooms|Room comparison|房间表现|Комнаты|部屋の比較|房間表現|Comparaison des salles|방별 실적|Comparar salas
room|Room|房间|Комната|部屋|房間|Salle|방|Sala
homes|Owned|主房|Свои|所有|主房|Contrôlées|소유|Propias
mines|Reserved|外矿|Резерв|予約|外礦|Réservées|외부 채굴지|Reservadas
energy|Energy|能量|Энергия|エネルギー|能量|Énergie|에너지|Energía
harvest|Energy harvested|能量采集|Добыто энергии|エネルギー採取|能量採集|Énergie récoltée|에너지 채취량|Energía extraída
repair|Build & repair|建造与维修|Стройка и ремонт|建設・修理|建造與維修|Construction et réparation|건설 및 수리|Construcción y reparación
spawn|Spawning|孵化耗能|Создание крипов|生成コスト|孵化耗能|Création|생성|Creación
upgrade|Controller upgrades|控制器升级|Улучшения|制御装置の強化|控制器升級|Améliorations du contrôleur|컨트롤러 업그레이드|Mejoras del controlador
parts|Body parts|身体部件|Части тела|パーツ|身體部件|Composants|신체 부위|Partes del cuerpo
growth|Upgrading|升级|Развитие|強化|升級|Amélioration|업그레이드|Mejoras
made|Parts spawned|孵化部件|Создано частей|生成パーツ|孵化部件|Composants créés|생성 부위|Partes creadas
lost|Parts lost|损失部件|Потеряно частей|損失パーツ|損失部件|Composants perdus|손실 부위|Partes perdidas
expense|Energy used|三项耗能|Расход|消費|三項耗能|Énergie consommée|에너지 사용량|Energía consumida
balance|Energy flow|能量收支|Баланс энергии|エネルギー収支|能量收支|Bilan énergétique|에너지 수지|Balance energético
interval|Current|本时段|Сейчас|現在|本時段|En cours|현재|Actual
chartNote|3h buckets. Dashed lines show the partial period. Usage includes building, repairs, spawning and upgrades.|每段 3 小时，虚线为未结束时段。耗能含建修、孵化和升级。|Периоды по 3 ч. Пунктир — текущий период. Расход на стройку, ремонт, крипов и улучшения.|3時間ごとに集計。破線は進行中。消費は建設、修理、生成、強化の合計。|每段 3 小時，虛線為未結束時段。耗能含建修、孵化和升級。|Intervalles de 3 h. Les pointillés indiquent la période en cours. Inclut construction, réparation, création et amélioration.|3시간 간격입니다. 점선은 진행 중인 기간입니다. 소비량에 건설, 수리, 생성 및 업그레이드가 포함됩니다.|Intervalos de 3 h. Las líneas discontinuas indican el periodo actual. Incluye construcción, reparación, creación y mejoras.
controller|Controller|控制器|Контроллер|コントローラー|控制器|Contrôleur|컨트롤러|Controlador
progress|Progress|升级进度|Прогресс|進捗|升級進度|Progression|진행률|Progreso
creeps|Creeps|驻房单位|Крипы|クリープ|駐房單位|Creeps|크립|Creeps
mineral|Mineral|矿物|Минерал|鉱物|礦物|Minerai|광물|Mineral
shield|Min. rampart|最低护盾|Мин. барьер|最小防壁|最低護盾|Rempart min.|최소 방벽 내구도|Defensa mínima
stock|Stored energy|两仓能量|Запас энергии|貯蔵エネルギー|兩倉能量|Énergie stockée|저장 에너지|Energía almacenada
sites|Sites|工地|Стройки|建設中|工地|Chantiers|건설 현장|Obras
road|Roads|道路|Дороги|道路|道路|Routes|도로|Carreteras
source|Source|能源节点|Источник|エネルギー源|能源節點|Source|에너지원|Fuente
extension|Extension|扩展|Расширение|拡張|擴充套件|Extension|확장 시설|Extensión
lab|Lab|实验室|Лаборатория|ラボ|實驗室|Laboratoire|연구소|Laboratorio
wall|Rampart|护盾|Барьер|防壁|護盾|Rempart|방벽|Barrera
previewRoom|Select a row to preview a room or its name to open it. Stored energy combines storage and terminal.|点击行预览，点击房间号进入房间。两仓能量合计 Storage 和 Terminal。|Выберите строку для просмотра или название для перехода в комнату. Запас включает склад и терминал.|行でプレビュー、部屋名で部屋を開きます。貯蔵量は倉庫とターミナルの合計。|點選列預覽，點選房間名稱進入房間。兩倉能量合計 Storage 和 Terminal。|Sélectionnez une ligne pour un aperçu ou le nom pour ouvrir la salle. L’énergie stockée inclut entrepôt et terminal.|행을 선택하면 미리 보고 방 이름을 누르면 방이 열립니다. 저장 에너지는 창고와 터미널의 합계입니다.|Selecciona una fila para una vista previa o el nombre para abrir la sala. Se suma la energía del almacén y la terminal.
skipped|Skipped|未计入|Пропущено|除外|未計入|Ignorées|건너뜀|Omitidas
credits|Account credits|账户余额|Кредиты|クレジット|帳戶餘額|Solde du compte|계정 잔액|Saldo de la cuenta
powerTab|Power|Power|Power|Power|Power|Power|Power|Power
periodNote|3-hour intervals. The dashed line marks the current interval.|每段 3 小时，虚线为未结束时段。|Интервал 3 ч. Пунктир обозначает текущий период.|3時間ごとに集計。破線は進行中。|每段 3 小時，虛線為未結束時段。|Intervalles de 3 h. La ligne pointillée marque l’intervalle actuel.|3시간 간격이며 점선은 현재 구간입니다.|Intervalos de 3 h. La línea discontinua indica el intervalo actual.
powerStock|Stored Power|两仓 Power|Запас Power|Power 在庫|兩倉 Power|Power stocké|저장된 Power|Power almacenado
powerBuffer|Power in spawns|待处理 Power|Power в Power Spawn|処理待ち Power|待處理 Power|Power en attente|생성기 내 Power|Power en generadores
accountPower|Account Power|账号 Power|Power аккаунта|アカウント Power|帳號 Power|Power du compte|계정 Power|Power de la cuenta
toNext|To next GPL|距下一级 GPL|До следующего GPL|次の GPL まで|距下一級 GPL|Prochain GPL|다음 GPL까지|Siguiente GPL
power|Power processed|已处理 Power|Обработано Power|処理 Power|已處理 Power|Power traité|처리한 Power|Power procesado
territories|Room rankings|房间排名|Владения|所有部屋ランキング|房間數量榜|Classement des salles|방 수 순위|Ranking de salas
ownership|Rooms by player|玩家房间排名|Комнаты игроков|プレイヤー別の部屋数|玩家房間排名|Salles par joueur|플레이어별 방|Salas por jugador
distribution|Room distribution|房间分布|Карта владений|部屋の分布|房間分佈|Répartition des salles|방 분포|Distribución de salas
controlPoints|Control points|控制点|Очки контроля|制御ポイント|控制點|Points de contrôle|제어 점수|Puntos de control
activityHint|Select a metric to compare players across this shard, including remote rooms.|点击指标可按该项排序，包含玩家在本分片外矿的贡献。|Выберите показатель для сравнения по шарду, включая удалённые комнаты.|指標を選ぶとリモート採掘を含むシャード全体で比較できます。|點擊指標可依該項排序，包含玩家在本分片外礦的貢獻。|Choisissez un indicateur pour comparer les joueurs du shard, salles distantes incluses.|지표를 선택해 외부 채굴을 포함한 샤드 전체 순위를 비교하세요.|Elige una métrica para comparar a los jugadores del shard, incluidas las salas remotas.
territoryNote|Only owned rooms count toward rank. Equal totals share a rank. Select a player or a map cell to see their rooms.|按主房数量排名，同数并列，外矿单列。点击玩家或地图格子查看房间分布。|Учитываются только владения. При равенстве место общее. Выберите игрока или клетку карты.|所有部屋数が同じ場合は同順位。プレイヤーかマップを選択すると分布を表示します。|按主房數量排名，同數並列，外礦單列。點選玩家或地圖格子檢視房間分佈。|Seules les salles contrôlées comptent. Les ex æquo partagent le même rang. Choisissez un joueur ou une case pour voir ses salles.|소유한 방만 집계하며 동점자는 같은 순위입니다. 플레이어나 지도 칸을 선택해 방을 확인하세요.|Solo cuentan las salas propias. En caso de empate se comparte puesto. Selecciona un jugador o una casilla para ver sus salas.
player|Player|玩家|Игрок|プレイヤー|玩家|Joueur|플레이어|Jugador
you|You|我|Вы|自分|我|Vous|나|Tú
myRank|My rank|我的排名|Моё место|自分の順位|我的排名|Mon rang|내 순위|Mi puesto
myDamage|My damage|我的伤害|Мой урон|自分のダメージ|我的傷害|Mes dégâts|내 피해량|Mi daño
myActivity|My conflicts|我的交战|Мои бои|自分の戦闘|我的交戰|Mes combats|내 교전|Mis combates
involved|Related rooms|相关房间|Связанные комнаты|関連する部屋|相關房間|Salles concernées|관련 방|Salas relacionadas
damageRank|Damage rank|伤害排名|Место по урону|ダメージ順位|傷害排名|Rang de dégâts|피해량 순위|Puesto por daño
activityNote|Includes rooms where you dealt damage and clashes in your owned or reserved rooms. Rank uses your damage only.|统计自己造成伤害的房间及主房和预订外矿的交战。排名仅按自己造成的伤害计算。|Ваш урон и бои в ваших и зарезервированных комнатах. Место по личному урону.|自分が攻撃した部屋と所有・予約した部屋の戦闘を含みます。順位は自分のダメージのみで計算します。|統計自己造成傷害的房間及主房和預訂外礦的交戰。排名僅按自己造成的傷害計算。|Inclut les salles où vous avez infligé des dégâts et les combats dans vos salles contrôlées ou réservées. Seuls vos dégâts déterminent votre rang.|피해를 입힌 방과 소유 또는 예약한 방의 전투를 포함합니다. 순위는 자신이 입힌 피해만 반영합니다.|Incluye salas donde causaste daño y combates en tus salas propias o reservadas. Solo tu daño cuenta para el puesto.
cacheTime|Snapshot lifetime|快照有效期|Срок действия данных|キャッシュ有効期間|快照保留時間|Durée des instantanés|스냅샷 유지 시간|Duración de capturas
cacheHint|Remembered accounts reuse local snapshots including financial data. Refresh manually anytime. Keep the last snapshot on network failure.|记住登录后可跨次启动复用本地快照，含账单视图。到期自动更新，可随时手动刷新。断网时保留上次快照。|До истечения срока доступны локальные данные и ручное обновление. При сбое остаётся последний снимок.|有効期間中はローカルデータを使用し、手動更新も可能です。通信失敗時は前回のデータを表示します。|記住登入後可跨次啟動複用本地快照，含帳單檢視。到期自動更新，可隨時手動重新整理。斷網時保留上次快照。|Les comptes mémorisés utilisent les instantanés locaux, finances comprises. Actualisez à tout moment. En cas de panne, le dernier est conservé.|로그인 상태를 저장하면 재무 데이터를 포함해 로컬 스냅샷을 재사용합니다. 언제든 새로 고칠 수 있으며 연결 오류 시 마지막 자료를 유지합니다.|Las cuentas recordadas reutilizan capturas locales, incluidas las finanzas. Actualiza cuando quieras. Si falla la red se conserva la última.
memoryOnly|Session only|仅本次会话|Только в сеансе|セッションのみ|僅本次會話|Session uniquement|현재 세션만|Solo sesión
byRoom|By room|按房间|По комнатам|部屋別|依房間|Par salle|방별|Por sala
byPlayer|By player|按玩家|По игрокам|プレイヤー別|依玩家|Par joueur|플레이어별|Por jugador
playerDamage|Player damage ranking|玩家伤害榜|Урон по игрокам|プレイヤー別ダメージ順位|玩家傷害榜|Dégâts par joueur|플레이어 피해 순위|Daño por jugador
topBattle|Top room|最高伤害房间|Лучшая комната|最大ダメージの部屋|最高傷害房間|Salle principale|최대 피해 방|Sala principal
damageShare|Shard share|分片占比|Доля шарда|シャード内の割合|分片佔比|Part du shard|샤드 비율|Porcentaje del shard
playerDamageHint|Each total includes only this player’s damage across the shard. Replays show the room’s latest clash.|仅汇总该玩家在本分片各房间造成的伤害。回放定位到房间最近一次交战。|Сумма урона этого игрока на шарде. Повторы показывают последний бой в комнате.|シャード内でそのプレイヤーが与えたダメージのみを集計。リプレイは部屋の最新の戦闘です。|僅加總該玩家在本分片各房間造成的傷害。重播定位至房間最近一次交戰。|Total des dégâts de ce joueur sur le shard. Les replays montrent le dernier combat de la salle.|샤드 전체에서 해당 플레이어가 준 피해만 합산합니다. 다시보기는 방의 마지막 교전입니다.|Solo se suma el daño de este jugador en el shard. La repetición muestra el último combate de la sala.
ranking|Damage ranking|房间伤害榜|Урон по комнатам|ダメージ順位|房間傷害榜|Classement par dégâts|피해량 순위|Clasificación por daño
multi|Multiple players|多人造成伤害|Несколько игроков|複数プレイヤー|多人造成傷害|Plusieurs joueurs|여러 플레이어|Varios jugadores
find|Room or player|房间或玩家|Комната или игрок|部屋・プレイヤー|房間或玩家|Salle ou joueur|방 또는 플레이어|Sala o jugador
players|Contributors|伤害贡献者|Игроки|プレイヤー|傷害貢獻者|Participants|참여자|Participantes
damage|PvP damage|累计伤害|Урон PvP|累計ダメージ|累計傷害|Dégâts PvP|PvP 피해량|Daño PvP
recent|Last clash|最近交战|Последний бой|直近の戦闘|最近交戰|Dernier combat|최근 교전|Último combate
replay|Replay|回放|Повтор|リプレイ|回放|Revoir|다시 보기|Repetición
replayUnavailable|No recording is available for this tick. Try again later or return to live.|该 tick 的回放暂不可用，可以稍后重试或返回实时画面。|Для этого тика нет записи. Повторите позже или вернитесь в эфир.|このティックの記録は利用できません。後でもう一度試すか、ライブに戻ってください。|此 tick 的回放暫不可用，請稍後重試或返回即時畫面。|Aucun enregistrement pour ce tick. Réessayez plus tard ou revenez au direct.|이 틱의 기록을 볼 수 없습니다. 나중에 다시 시도하거나 실시간 화면으로 돌아가세요.|No hay grabación para este tick. Vuelve a intentarlo más tarde o regresa al directo.
ago|ticks ago|tick 前|тиков назад|tick 前|tick 前|ticks passés|틱 전|ticks atrás
heat|Conflict map|冲突分布|Карта боёв|戦闘分布|衝突分佈|Carte des combats|교전 지도|Mapa de combates
low|Low|低|Мин.|低|低|Faible|낮음|Bajo
high|High|高|Макс.|高|高|Élevé|높음|Alto
scanned|Scanned|已扫描|Проверено|調査済み|已掃描|Analysées|스캔 완료|Analizadas
hot|Combat rooms|交战房间|Комнат в бою|戦闘部屋|交戰房間|Salles en combat|교전 중인 방|Salas en combate
peak|Peak damage|最高单房伤害|Макс. урон|最大ダメージ|最高單房傷害|Dégâts max.|최대 피해량|Daño máximo
battleNote|Room names open live play. Select a time to replay the last reported PvP tick. Damage alone does not establish sides or winners.|点击房间名查看实况，点击最近交战回放对应 tick。按房间汇总伤害，无法推断敌我与胜负。|Название открывает комнату, время — повтор последнего боя. Урон не определяет победителя.|部屋名で実況、時刻で直近の戦闘を再生。ダメージだけでは勝敗を判定できません。|點選房間名檢視實況，點選最近交戰回放對應 tick。按房間彙總傷害，無法推斷敵我與勝負。|Le nom ouvre la salle. L’heure lance la dernière action PvP signalée. Les dégâts seuls ne déterminent ni les camps ni le vainqueur.|방 이름을 누르면 현재 방을 엽니다. 시간을 누르면 최근 PvP 틱을 재생합니다. 피해량만으로 진영이나 승패를 알 수 없습니다.|El nombre abre la sala. Selecciona la hora para reproducir el último tick PvP registrado. El daño no determina los bandos ni el ganador.
buy|Purchases|采购支出|Покупки|購入|採購支出|Achats|구매|Compras
sell|Sales|销售收入|Продажи|売上|銷售收入|Ventes|판매|Ventas
other|Other|其他|Прочее|その他|其他|Autre|기타|Otro
net|Net cash flow|现金净额|Баланс|純収支|現金淨額|Flux net|순현금 흐름|Flujo neto
margin|Est. craft margin|加工毛利估算|Прибыль от крафта|加工粗利の推定|加工毛利估算|Marge de production estimée|예상 가공 이익|Margen de producción estimado
daily|Daily volume|每日成交|По дням|日別取引|每日成交|Volume quotidien|일별 거래|Volumen diario
history|Daily breakdown|每日收支|Дневной отчёт|日別明細|每日收支|Détail par jour|일별 상세|Desglose diario
top|Top resources|物资前三名|Лучшие ресурсы|資源トップ3|物資前三名|Meilleures ressources|상위 자원|Recursos principales
profit|Net proceeds|售出净收益|Чистый доход|販売純収入|售出淨收益|Produit net|순수익|Ingresos netos
qty|Units sold|销量|Продано|販売数量|銷量|Unités vendues|판매 수량|Unidades vendidas
resource|Resource|资源|Ресурс|資源|資源|Ressource|자원|Recurso
performance|By resource|品种表现|По ресурсам|資源別|品種表現|Par ressource|자원별 실적|Por recurso
orders|Transactions|交易流水|Транзакции|取引履歴|交易流水|Transactions|거래 내역|Transacciones
date|Date|日期|Дата|日付|日期|Date|날짜|Fecha
direction|Direction|方向|Тип|種類|方向|Sens|방향|Dirección
quantity|Quantity|数量|Кол-во|数量|數量|Quantité|수량|Cantidad
price|Price|单价|Цена|単価|單價|Prix|단가|Precio
change|Cash flow|账户变动|Изменение|増減|帳戶變動|Flux|잔액 변동|Flujo de caja
freight|Freight|运费|Доставка|送料|運費|Transport|운송비|Transporte
cost|Inputs|原料及生产|Сырьё|材料費|原料及生產|Intrants|원료|Insumos
unit|Per unit|单位收益|За шт.|単位収益|單位收益|Par unité|단위당|Por unidad
product|Crafted|加工品|Продукты|加工品|加工品|Transformées|가공품|Elaborados
raw|Raw & other|原料及其他|Сырьё|原料など|原料及其他|Brutes et autres|원료 및 기타|Materias primas y otros
today|Today|今天|Сегодня|今日|今天|Aujourd’hui|오늘|Hoy
partial|Partial history. Refresh to continue backfilling.|正在分批回填历史，可刷新继续。|Часть истории. Обновите для загрузки.|一部履歴のみ。更新で続きを取得。|正在分批迴填歷史，可重新整理繼續。|Historique incomplet. Actualisez pour charger la suite.|일부 기록만 있습니다. 새로 고치면 이전 기록을 불러옵니다.|Historial parcial. Actualiza para seguir cargando.
missing|Some prices unavailable|部分价格缺失|Не все цены доступны|一部の価格なし|部分價格缺失|Certains prix manquent|일부 가격 없음|Faltan algunos precios
average|Market average|市场均价|Средняя цена|市場平均|市場均價|Moyenne du marché|시장 평균|Media del mercado
purchase|Purchase + freight|采购含运费|Закупка с доставкой|購入と送料|採購含運費|Achat + transport|구매가 + 운송비|Compra + transporte
method|Shard transactions only. Craft costs use seven-day weighted purchases or market averages plus energy and freight. Raw sales deduct freight only. Missing values stay blank and are excluded from net rankings.|仅统计所选分片的交易。加工品按前 7 天采购加权价或行情估原料，加生产用能和运费。原料仅扣运费，成本不明时不计入净收益排名。|Сделки шарда. Для крафта учтены закупки за 7 дней или рынок, энергия и доставка. Для сырья только доставка. Неполные суммы исключены из рейтинга.|シャード別。加工原価は7日間の加重購入価格または市場平均に生産エネルギーと送料を加算。原料は送料のみ。欠損は純収入順位から除外。|僅統計所選分片的交易。加工品按前 7 天採購加權價或行情估原料，加生產用能和運費。原料僅扣運費，成本不明時不計入淨收益排名。|Transactions de ce shard uniquement. Le coût de production utilise les achats pondérés sur 7 jours ou les moyennes du marché, plus énergie et transport. Pour les matières brutes, seul le transport est déduit. Les valeurs manquantes sont exclues du classement net.|현재 샤드의 거래만 집계합니다. 가공 비용은 7일 가중 평균 구매가 또는 시장 평균가에 에너지와 운송비를 더합니다. 원료 판매는 운송비만 차감합니다. 미확인 값은 비워 두며 순수익 순위에서 제외합니다.|Solo transacciones del shard. El coste de fabricación usa compras ponderadas de 7 días o medias del mercado más energía y transporte. Para las materias primas solo se resta el transporte. Se excluyen los valores desconocidos del ranking neto.
licenses|Third-party notices|第三方许可|Сторонние лицензии|サードパーティーのライセンス|第三方許可|Licences tierces|타사 라이선스|Licencias de terceros
notice|Unofficial companion for Screeps World|非官方 Screeps World 客户端|Неофициальный клиент Screeps World|非公式 Screeps World クライアント|非官方 Screeps World 客戶端|Compagnon non officiel de Screeps World|Screeps World 비공식 도우미|Aplicación no oficial de Screeps World
chat|Messages|私信|Сообщения|メッセージ|私訊|Messages|메시지|Mensajes
findPlayer|Search players|搜索玩家|Поиск игроков|プレイヤーを検索|搜尋玩家|Chercher un joueur|플레이어 검색|Buscar jugadores
newChat|Start a conversation|发起会话|Начать диалог|会話を開始|發起會話|Nouvelle conversation|새 대화|Nueva conversación
unread|Unread|未读|Не прочитано|未読|未讀|Non lu|읽지 않음|Sin leer
firstMessage|Send the first message|发送第一条消息|Отправьте первое сообщение|最初のメッセージを送信|傳送第一條訊息|Envoyez le premier message|첫 메시지를 보내세요|Envía el primer mensaje
messageHint|Write a message in Markdown…|输入消息，支持 Markdown…|Напишите сообщение в Markdown…|メッセージを入力（Markdown 対応）…|輸入訊息，支援 Markdown…|Écrire en Markdown…|Markdown으로 메시지 작성…|Escribe un mensaje en Markdown…
compose|Message|消息正文|Текст сообщения|メッセージ本文|訊息內容|Message|메시지|Mensaje
image|Image|图片|Изображение|画像|圖片|Image|이미지|Imagen
editMessage|Edit|编辑|Править|編集|編輯|Modifier|편집|Editar
previewMessage|Preview|预览|Просмотр|プレビュー|預覽|Aperçu|미리 보기|Vista previa
send|Send|发送|Отправить|送信|傳送|Envoyer|보내기|Enviar
lineBreak|Shift + Enter for a new line|Shift + Enter 换行|Shift + Enter для новой строки|Shift + Enter で改行|Shift + Enter 換行|Maj + Entrée pour une nouvelle ligne|Shift + Enter로 줄 바꿈|Mayús + Enter para salto de línea
mailSync|Account inbox · refreshes every 30 s|账号私信 · 每 30 秒刷新|Личные сообщения · обновление каждые 30 с|アカウント共通 · 30 秒ごとに更新|帳號私訊 · 每 30 秒重新整理|Messagerie du compte · toutes les 30 s|계정 메시지 · 30초마다 갱신|Bandeja de la cuenta · cada 30 s
demoChat|Demo · messages stay here|演示模式 · 消息仅在本地显示|Демо · сообщения остаются здесь|デモ · 実際には送信されません|示範模式 · 訊息僅在本地顯示|Démo · messages locaux|데모 · 로컬 메시지|Demo · mensajes locales
notFound|Enter another player's exact name.|请输入其他玩家的完整名称。|Укажите точное имя другого игрока.|他のプレイヤーの名前を正確に入力してください。|請輸入其他玩家的完整名稱。|Saisissez le nom exact d’un autre joueur.|다른 플레이어의 정확한 이름을 입력하세요.|Escribe el nombre exacto de otro jugador.
chatPermission|Messages unavailable. Check your token permissions for user/messages and user/find.|私信不可用，请检查令牌的 user/messages 和 user/find 权限。|Сообщения недоступны. Проверьте разрешения токена для user/messages и user/find.|メッセージを利用できません。トークンの user/messages と user/find の権限を確認してください。|私訊不可用，請檢查權杖的 user/messages 和 user/find 許可權。|Messages indisponibles. Vérifiez les droits du jeton pour user/messages et user/find.|메시지에 접근할 수 없습니다. user/messages 및 user/find 토큰 권한을 확인하세요.|Mensajes no disponibles. Comprueba los permisos del token para user/messages y user/find.
sendUnknown|Delivery unconfirmed. Refresh the conversation before trying again.|无法确认是否送达，请先刷新会话再决定是否重发。|Доставка не подтверждена. Обновите диалог перед повтором.|送信を確認できません。再送の前に会話を更新してください。|無法確認是否送達，請先重新整理會話再決定是否重發。|Envoi non confirmé. Actualisez avant de réessayer.|전송 여부를 확인할 수 없습니다. 재시도 전에 대화를 새로 고치세요.|Envío sin confirmar. Actualiza la conversación antes de reintentar.
sendKey|Send message with|发送私信快捷键|Клавиши отправки|送信キー|傳送私訊快捷鍵|Raccourci d’envoi|메시지 전송 키|Tecla de envío
keyHint|Shift + Enter always inserts a new line.|Shift + Enter 始终换行。|Shift + Enter всегда вставляет новую строку.|Shift + Enter で常に改行します。|Shift + Enter 始終換行。|Maj + Entrée insère toujours une nouvelle ligne.|Shift + Enter는 항상 줄을 바꿉니다.|Mayús + Enter siempre inserta una línea nueva.
about|About|关于|О приложении|このアプリについて|關於|À propos|정보|Acerca de
checkUpdate|Check for updates|检查更新|Проверить обновления|更新を確認|檢查更新|Rechercher des mises à jour|업데이트 확인|Buscar actualizaciones
checking|Checking GitHub…|正在检查 GitHub…|Проверяем GitHub…|GitHub を確認中…|正在檢查 GitHub…|Vérification sur GitHub…|GitHub 확인 중…|Consultando GitHub…
currentVersion|You're up to date.|已是最新版本。|Установлена последняя версия.|最新バージョンです。|已是最新版本。|Votre version est à jour.|최신 버전입니다.|Tienes la última versión.
newVersion|Download|下载新版本|Скачать|ダウンロード|下載新版本|Télécharger|다운로드|Descargar
checkHint|Check GitHub Releases for a newer version.|从 GitHub Releases 检查新版本。|Проверить новую версию на GitHub Releases.|GitHub Releases で新しいバージョンを確認します。|從 GitHub Releases 檢查新版本。|Rechercher une version plus récente sur GitHub Releases.|GitHub Releases에서 최신 버전을 확인합니다.|Busca versiones nuevas en GitHub Releases.
updateFailed|Unable to check GitHub. Try again later.|暂时无法连接 GitHub，请稍后重试。|Не удалось проверить GitHub. Повторите позже.|GitHub に接続できません。後でもう一度お試しください。|暫時無法連線 GitHub，請稍後重試。|GitHub inaccessible. Réessayez plus tard.|GitHub에 연결할 수 없습니다. 나중에 다시 시도하세요.|No se pudo consultar GitHub. Inténtalo más tarde.
page|Page|页码|Страница|ページ|頁碼|Page|페이지|Página
before|Previous|上一页|Назад|前へ|上一頁|Précédent|이전|Anterior
after|Next|下一页|Далее|次へ|下一頁|Suivant|다음|Siguiente
bought|Units bought|买入量|Куплено|購入数|買入量|Unités achetées|구매 수량|Unidades compradas
time|Time|成交时间|Время|時刻|成交時間|Heure|시각|Hora
filter|Resource or room|资源或房间|Ресурс или комната|資源・部屋|資源或房間|Ressource ou salle|자원 또는 방|Recurso o sala
cacheError|Local data unavailable. Check free space.|本地数据不可用，请检查磁盘空间。|Локальный архив недоступен.|ローカル履歴を利用できません。|本地資料不可用，請檢查磁碟空間。|Données locales indisponibles. Vérifiez l’espace libre.|로컬 데이터 오류입니다. 여유 공간을 확인하세요.|Datos locales no disponibles. Comprueba el espacio libre.
remember|Remember me|记住登录状态|Запомнить меня|ログイン状態を保存|記住登入狀態|Rester connecté|로그인 유지|Recordar sesión
rememberHint|Stored in Windows Credential Manager for this user.|令牌保存在当前用户的 Windows 凭据管理器中。|Токен хранится в диспетчере учётных данных Windows.|現在のユーザーの Windows 資格情報に保存します。|權杖儲存在當前使用者的 Windows 憑據管理器中。|Enregistré dans le Gestionnaire d’identifiants Windows de cet utilisateur.|현재 사용자의 Windows 자격 증명 관리자에 저장합니다.|Guardado en el Administrador de credenciales de Windows del usuario.
restoring|Restoring session…|正在恢复登录…|Восстановление сеанса…|ログインを復元中…|正在恢復登入…|Restauration de la session…|세션 복원 중…|Restaurando sesión…
restoreFailed|Could not restore the previous session.|上次登录暂时无法恢复。|Не удалось восстановить сеанс.|ログインを復元できません。|上次登入暫時無法恢復。|Échec de la restauration de la session.|이전 세션을 복원할 수 없습니다.|No se pudo restaurar la sesión.
forget|Forget saved login|清除已保存的登录|Удалить сохранённый вход|保存したログインを消去|清除已儲存的登入|Oublier la connexion|저장된 로그인 삭제|Olvidar sesión
browser|Could not open the browser. Copy the address below.|无法打开默认浏览器，请复制下方地址。|Не удалось открыть браузер. Скопируйте ссылку.|ブラウザーを開けません。下のアドレスをコピーしてください。|無法開啟預設瀏覽器，請複製下方地址。|Impossible d’ouvrir le navigateur. Copiez l’adresse ci-dessous.|브라우저를 열 수 없습니다. 아래 주소를 복사하세요.|No se pudo abrir el navegador. Copia la dirección.
vault|Windows Credential Manager is unavailable. Check Windows settings or try a session without saving.|无法访问 Windows 凭据管理器，请检查系统设置，或尝试不保存登录。|Проверьте доступ к диспетчеру учётных данных Windows.|Windows 資格情報マネージャーの設定を確認してください。|無法訪問 Windows 憑據管理器，請檢查系統設定，或嘗試不儲存登入。|Gestionnaire d’identifiants indisponible. Vérifiez Windows ou connectez-vous sans enregistrer.|Windows 자격 증명 관리자를 사용할 수 없습니다. 설정을 확인하거나 로그인 정보를 저장하지 마세요.|El Administrador de credenciales no está disponible. Comprueba Windows o inicia sesión sin guardarla.
workspace|Workspace|工作区|Рабочая область|ワークスペース|工作區|Espace de travail|작업 공간|Espacio de trabajo
appearance|Appearance|外观|Оформление|外観|外觀|Apparence|모양|Apariencia
visual|Visual style|视觉风格|Стиль|スタイル|視覺風格|Style visuel|시각 스타일|Estilo visual
mode|Color mode|颜色模式|Цветовой режим|カラーモード|顏色模式|Mode de couleurs|색상 모드|Modo de color
modeHint|Choose light, dark or match Windows.|使用浅色或深色模式，或跟随系统设置。|Светлый, тёмный или системный режим.|ライト、ダーク、またはシステムに合わせます。|使用淺色或深色模式，或跟隨系統設定。|Clair, sombre ou selon Windows.|밝게, 어둡게 또는 Windows 설정을 선택하세요.|Elige claro, oscuro o según Windows.
palette|Theme|主题|Тема|テーマ|主題|Thème|테마|Tema
paletteHint|Choose a preset, then adjust colors and type.|先选择一个预设，再调整颜色和字体。|Выберите тему и настройте цвета и шрифт.|プリセットから色とフォントを調整します。|先選擇一個預設，再調整顏色和字型。|Choisissez un thème puis ajustez les couleurs et la police.|테마를 선택한 후 색상과 글꼴을 조정합니다.|Elige un tema y ajusta los colores y la fuente.
accent|Accent|强调色|Акцент|アクセント|強調色|Accent|강조색|Acento
accentHint|Highlights and selected controls|高亮显示和选中控件的颜色|Цвет выделения и элементов|選択中の項目やボタンの色|高亮顯示和選中控制元件的顏色|Surbrillance et commandes sélectionnées|강조 표시와 선택한 컨트롤|Resaltado y controles seleccionados
bg|Background|背景|Фон|背景|背景|Arrière-plan|배경|Fondo
bgHint|Main window and panel surfaces|应用内容与面板的背景色|Фон окна и панелей|画面とパネルの背景色|應用內容與面板的背景色|Fenêtre principale et panneaux|기본 창과 패널 배경|Ventana principal y paneles
fg|Foreground|前景|Текст|前景|前景|Premier plan|전경|Primer plano
fgHint|Primary text and icons|主要文本与图标颜色|Основной текст и значки|主な文字とアイコン|主要文本與圖示顏色|Texte et icônes principaux|주요 텍스트와 아이콘|Texto e iconos principales
reset|Restore defaults|重置为默认设置|Сбросить|初期設定に戻す|重置為預設設定|Rétablir les valeurs par défaut|기본값 복원|Restablecer valores
motion|Interface animations|界面动效|Анимации|アニメーション|介面動效|Animations de l’interface|인터페이스 애니메이션|Animaciones de interfaz
motionHint|Animate panels and controls when your system allows.|切换面板和控件时使用动效，尊重系统的减弱动画设置。|Анимация панелей с учётом системных настроек.|システムの視差効果設定に従います。|切換面板和控制元件時使用動效，尊重系統的減弱動畫設定。|Anime les panneaux et commandes si le système le permet.|시스템에서 허용하면 패널과 컨트롤에 애니메이션을 적용합니다.|Anima paneles y controles cuando el sistema lo permite.
appearanceHint|Customize the colors and typography of PowerToys.|选择应用的颜色和字体。|Настройте цвета и шрифты PowerToys.|色とフォントを設定します。|選擇應用的顏色和字型。|Personnalisez les couleurs et la police de PowerToys.|PowerToys의 색상과 글꼴을 조정합니다.|Personaliza los colores y la tipografía de PowerToys.
saved|Saved|已保存|Сохранено|保存済み|已儲存|Enregistré|저장됨|Guardado
hide|Hide token|隐藏令牌|Скрыть токен|トークンを隠す|隱藏權杖|Masquer le jeton|토큰 숨기기|Ocultar token
show|Show token|显示令牌|Показать токен|トークンを表示|顯示權杖|Afficher le jeton|토큰 표시|Mostrar token
diagnostics|Diagnostics|诊断日志|Диагностика|診断ログ|診斷日誌|Diagnostic|진단 로그|Diagnóstico
logLevel|Log level|日志级别|Уровень журнала|ログレベル|日誌層級|Niveau de journalisation|로그 수준|Nivel de registro
logsOff|Off|关闭|Выкл.|オフ|關閉|Désactivé|끄기|Desactivado
showDemo|Show demo account|显示演示账号|Показывать демоаккаунт|デモアカウントを表示|顯示示範帳號|Afficher le compte démo|데모 계정 표시|Mostrar cuenta de prueba
debugLogsHint|Debug adds page and MCP timings plus CPU, memory and GPU memory every 5 s, even in the tray. Sustained high renderer CPU triggers 1 s thread samples for up to 20 s.|调试模式记录页面、MCP 耗时，每 5 秒采样 CPU、内存和显存，托盘中也会记录。渲染进程持续高占用时，每秒采样线程，最长 20 秒。|Отладка записывает экран, время MCP, ЦП, память и видеопамять каждые 5 с даже в трее. При высокой нагрузке рендерера потоки измеряются каждую секунду до 20 с.|デバッグ時はページと MCP の所要時間に加え、トレイ内でも 5 秒ごとに CPU・メモリ・GPU メモリを記録します。描画負荷が高いときは最長 20 秒間、毎秒スレッドを計測します。|偵錯模式記錄頁面、MCP 耗時，每 5 秒取樣 CPU、記憶體和顯示記憶體，縮至系統匣仍會記錄。渲染程序持續高負載時，每秒取樣執行緒，最長 20 秒。|Le débogage ajoute la vue, les durées MCP et les mesures CPU, RAM et mémoire GPU toutes les 5 s, même en arrière-plan. Si le rendu reste chargé, les threads sont mesurés chaque seconde pendant 20 s au maximum.|디버그 모드는 화면과 MCP 소요 시간을 기록하며 트레이에서도 5초마다 CPU, 메모리, GPU 메모리를 측정합니다. 렌더러 부하가 지속되면 최대 20초간 매초 스레드를 측정합니다.|La depuración registra la vista, la duración de MCP y el uso de CPU, RAM y memoria GPU cada 5 s, incluso en la bandeja. Si persiste la carga del renderizador, mide los hilos cada segundo durante 20 s como máximo.
diagnosticsHint|Standard records network status and latency, rendering, long tasks, errors and MCP call counts.|标准模式记录网络状态与耗时、地图绘制、长任务、错误和 MCP 调用次数。|Состояние сети, задержки, время отрисовки, долгие задачи, ошибки и вызовы MCP.|通信状態と遅延、地図描画時間、長いタスク、エラーと MCP 呼び出し回数を記録します。|記錄網路狀態與耗時、地圖繪製耗時、介面長任務、錯誤與 MCP 呼叫次數。|État du réseau, latence, rendu de la carte, tâches longues, erreurs et appels MCP.|네트워크 상태 및 지연, 지도 렌더링 시간, 긴 작업, 오류 및 MCP 호출 수.|Estado de red, latencia, tiempo de dibujo, tareas largas, errores y llamadas MCP.
logRetention|Keep logs for|日志保留时间|Срок хранения|保存期間|日誌保留時間|Durée de conservation|로그 보관 기간|Conservar durante
logLimit|4 MiB per UTC day plus up to 48 MiB for debug data. Shortening retention deletes older files immediately.|每天按 UTC 分文件，基础日志上限 4 MiB，调试日志另限 48 MiB。缩短期限会立即删除过期文件。|В сутки UTC до 4 МиБ и ещё 48 МиБ для отладки. Сокращение срока сразу удаляет старые файлы.|UTC 日ごとに通常 4 MiB、デバッグ用に追加で 48 MiB まで。期間を短縮すると古いファイルはすぐに削除されます。|每天依 UTC 分檔，基本日誌上限 4 MiB，偵錯日誌另限 48 MiB。縮短期限會立即刪除過期檔案。|4 Mio par jour UTC, plus 48 Mio pour le débogage. Réduire la durée supprime immédiatement les anciens fichiers.|UTC 하루 기준 기본 4 MiB, 디버그 추가 48 MiB까지입니다. 기간을 줄이면 만료된 파일은 즉시 삭제됩니다.|4 MiB por día UTC más 48 MiB para depuración. Reducir el plazo elimina de inmediato los archivos antiguos.
logFiles|Local files|本地日志文件|Локальные файлы|ローカルファイル|本機日誌檔案|Fichiers locaux|로컬 파일|Archivos locales
localLogs|Stored only on this device. Excludes tokens, code, messages and response bodies.|仅保存在本机。日志不含令牌、脚本、消息正文和接口返回内容。|Только на устройстве. Без токенов, кода, сообщений и тел ответов.|この端末にのみ保存。トークン、コード、メッセージ、応答本文は除外します。|僅儲存在本機，不含權杖、程式碼、訊息及回應內容。|Sur cet appareil uniquement, sans jetons, code, messages ni corps des réponses.|이 기기에만 저장됩니다. 토큰, 코드, 메시지, 응답 본문은 제외됩니다.|Solo en este dispositivo. Se excluyen tokens, código, mensajes y cuerpos de respuesta.
openLogs|Open folder|打开文件夹|Открыть папку|フォルダーを開く|開啟資料夾|Ouvrir le dossier|폴더 열기|Abrir carpeta
confirmClearLogs|Delete all diagnostic logs on this device?|确定删除本机所有诊断日志吗？|Удалить все журналы диагностики?|診断ログをすべて削除しますか？|確定刪除所有診斷日誌嗎？|Supprimer tous les journaux de diagnostic ?|모든 진단 로그를 삭제할까요?|¿Borrar todos los registros de diagnóstico?
logsCleared|Logs cleared|日志已清空|Журналы очищены|消去しました|日誌已清空|Journaux effacés|로그를 지웠습니다|Registros borrados
logError|Could not access diagnostics.|无法访问诊断日志。|Журнал недоступен.|診断ログにアクセスできません。|無法存取診斷日誌。|Journaux indisponibles.|진단 로그에 접근할 수 없습니다.|No se pudo acceder a los registros.
restoreWindow|Restore window|还原窗口|Восстановить окно|元に戻す|還原視窗|Restaurer la fenêtre|창 복원|Restaurar ventana
minimize|Minimize|最小化|Свернуть|最小化|最小化|Réduire|최소화|Minimizar
maximize|Maximize or restore|最大化或还原|Развернуть или восстановить|最大化・元に戻す|最大化或還原|Agrandir ou restaurer|최대화 또는 복원|Maximizar o restaurar
close|Close|关闭|Закрыть|閉じる|關閉|Fermer|닫기|Cerrar
collapse|Toggle sidebar|切换侧栏|Боковая панель|サイドバーの切り替え|切換側欄|Afficher ou masquer la barre latérale|사이드바 전환|Alternar barra lateral
navBack|Back|后退|Назад|戻る|上一頁|Précédent|뒤로|Atrás
navForward|Forward|前进|Вперёд|進む|下一頁|Suivant|앞으로|Adelante
keyboard|Keyboard shortcuts|键盘快捷键|Горячие клавиши|キーボードショートカット|鍵盤快捷鍵|Raccourcis clavier|키보드 단축키|Atajos de teclado
liveAccount|Connected|已连接|Подключено|接続済み|已連線|Connecté|연결됨|Conectado
localOnly|Session only|仅本次会话|До выхода|セッションのみ|僅本次會話|Session uniquement|세션 전용|Solo sesión
allRooms|All rooms|全部房间|Все комнаты|全部屋|全部房間|Toutes les salles|모든 방|Todas las salas
lastDay|24h view|过去 24 小时|За 24 ч|過去 24 時間|過去 24 小時|Dernières 24 h|최근 24시간|Últimas 24 h
details|Details|明细|Подробности|詳細|明細|Détails|상세|Detalles
retry|Retry|重试|Повторить|再試行|重試|Réessayer|다시 시도|Reintentar
cache|Snapshot|快照|Снимок|スナップショット|快照|Instantané|스냅샷|Captura
docs|API reference|API 文档|Справочник API|API ドキュメント|API 文件|Référence API|API 문서|Documentación API
defaultTheme|Default|默认|По умолчанию|デフォルト|預設|Par défaut|기본값|Predeterminado
cpuUnlock|CPU Unlocks|CPU 解锁|Разблокировки CPU|CPU 解除|CPU 解鎖|Déblocages CPU|CPU 잠금 해제|Desbloqueos CPU
pixels|Pixels|像素|Пиксели|ピクセル|像素|Pixels|픽셀|Píxeles
accessKeys|Access keys|访问密钥|Ключи доступа|アクセスキー|存取金鑰|Clés d’accès|접근 키|Claves de acceso
expansionRank|Expansion rank|扩张排名|Ранг экспансии|拡張順位|擴張排名|Rang d’expansion|확장 순위|Puesto de expansión
powerRank|Power rank|Power 排名|Ранг Power|Power 順位|Power 排名|Rang Power|Power 순위|Puesto de Power
nextGcl|To next GCL|距下一 GCL|До следующего GCL|次の GCL まで|距下一 GCL|Prochain GCL|다음 GCL까지|Siguiente GCL
debugMode|Debug mode|调试模式|Режим отладки|デバッグモード|偵錯模式|Mode débogage|디버그 모드|Modo de depuración
demoHint|Show the demo account on the sign-in screen. Turning this off exits the demo.|在登录界面显示演示账号。关闭时将退出演示。|Показать демо на экране входа. Отключение завершит демо.|ログイン画面でデモを表示。オフにするとデモを終了します。|在登入畫面顯示示範帳號。關閉時會退出示範。|Afficher le compte démo à la connexion. Désactiver pour quitter la démo.|로그인 화면에 데모 계정을 표시합니다. 끄면 데모가 종료됩니다.|Muestra la demo al iniciar sesión. Desactivarlo cierra la demo.
mcp|MCP server|MCP 服务器|Сервер MCP|MCP サーバー|MCP 伺服器|Serveur MCP|MCP 서버|Servidor MCP
mcpOn|Sharing|共享中|Доступ открыт|共有中|共享中|Partage actif|공유 중|Compartiendo
mcpOff|Off|已关闭|Выключено|オフ|已關閉|Désactivé|꺼짐|Desactivado
mcpRemember|Sign in and enable Remember me to share snapshots.|请先登录并启用「记住登录状态」，再共享快照。|Войдите и включите запоминание входа.|ログイン状態の保存を有効にしてください。|請先登入並啟用「記住登入狀態」再分享快照。|Connectez-vous et activez la mémorisation du compte.|로그인 후 로그인 상태 유지를 켜세요.|Inicia sesión y activa Recordarme para compartir datos.
mcpShard|Turn sharing off and on to share this shard instead.|共享的是其他分片。关闭后重新开启即可共享当前分片。|Отключите и включите доступ для текущего шарда.|共有を再度オンにすると現在のシャードへ切り替わります。|重新開啟分享可切換至目前的分片。|Réactivez le partage pour ce shard.|공유를 껐다 켜 현재 샤드로 전환하세요.|Vuelve a activar para compartir este shard.
mcpTools|Available tools|可用工具|Инструменты|利用可能なツール|可用工具|Outils disponibles|사용 가능한 도구|Herramientas disponibles
mcpHint|Share this shard’s overview, rankings and API reference. The latest snapshots remain available when the app closes.|向本机智能体共享当前分片的概览、排行榜和 API 文档。应用退出后仍可读取最近的快照。|Сводка, рейтинги и справочник доступны и после закрытия приложения.|概要、ランキング、API の最新のスナップショットは終了後も利用できます。|分享目前分片的概覽、排行榜及 API 文件。關閉應用程式後仍可讀取快照。|Partagez le bilan, les classements et la documentation. Les instantanés restent accessibles après fermeture.|개요, 순위 및 API 문서를 공유합니다. 앱을 닫아도 스냅샷은 유지됩니다.|Comparte el resumen, las clasificaciones y la API. Las capturas siguen disponibles al cerrar la aplicación.
mcpPrivacy|Disabling sharing or signing out revokes access and clears MCP snapshots.|关闭共享或退出登录后将撤销访问权限并清除 MCP 快照。|Выход или отключение доступа удаляет снимки MCP.|ログアウトまたは共有停止でアクセス権と保存データを削除します。|停止分享或登出時會撤銷存取權並清除 MCP 快照。|La déconnexion ou l’arrêt du partage efface les instantanés MCP et révoque l’accès.|로그아웃하거나 공유를 끄면 MCP 스냅샷과 접근 권한이 삭제됩니다.|Al salir o desactivar el acceso se borran las capturas de MCP.
mcpDesktop|Desktop tools|桌面工具|Инструменты приложения|デスクトップツール|桌面工具|Outils de bureau|데스크톱 도구|Herramientas de escritorio
mcpLiveHint|While the app is open, local clients can read holdings, trades and private messages and simulate invasions locally with your active script. Each transfer, order or message requires approval here.|应用运行时，本机客户端可读取库存、账单和私信，也可用实服脚本在本地模拟入侵。转账、交易和发送私信均须在应用内逐笔确认。|Пока приложение открыто, клиенты могут читать запасы, сделки и личные сообщения и моделировать вторжения локально с вашим скриптом. Отправка и сделки требуют подтверждения.|起動中は在庫、取引、私信の読み取りと、実稼働スクリプトを使ったローカル侵攻シミュレーションを許可します。送信と注文には毎回確認が必要です。|程式執行期間，本機用戶端可讀取庫存、帳單和私訊，也可用實服腳本在本機模擬入侵。轉帳、交易和傳送私訊都須逐筆確認。|Les clients locaux peuvent lire les stocks, transactions et messages privés et simuler une invasion avec votre script actif lorsque l’application est ouverte. Chaque envoi ou ordre nécessite votre accord.|앱 실행 중 로컬 클라이언트가 재고, 거래 내역과 쪽지를 읽고 활성 스크립트로 로컬 침공 시뮬레이션을 실행할 수 있습니다. 전송과 주문은 매번 승인이 필요합니다.|Con la aplicación abierta, los clientes locales pueden leer el inventario, las operaciones y los mensajes privados y simular invasiones en local con tu script activo. Cada envío y orden requiere aprobación.
mcpReady|Connected|已连接|Подключено|接続中|已連線|Connecté|연결됨|Conectado
mcpOffline|Disconnected|未连接|Отключено|未接続|未連線|Déconnecté|연결 끊김|Desconectado
mcpWrite|Requires approval|需要确认|Нужно подтверждение|確認が必要|需要確認|Approbation requise|승인 필요|Requiere aprobación
mcpConfirm|A local agent requested this action. Review the details before confirming.|本机智能体请求执行此操作。请核对明细后再确认。|Запрос от локального агента. Проверьте данные перед подтверждением.|ローカルエージェントの要求です。内容をご確認ください。|本機代理程式提出此要求。請先核對明細。|Un agent local demande cette opération. Vérifiez avant de confirmer.|로컬 에이전트가 요청한 작업입니다. 승인 전에 확인하세요.|Un agente local ha solicitado esta acción. Revísala antes de confirmar.
mcpReview|Review request|核对请求|Проверить|内容を確認|核對請求|Vérifier|요청 검토|Revisar
searchTools|Search tools|搜索工具|Поиск инструментов|ツールを検索|搜尋工具|Rechercher un outil|도구 검색|Buscar herramientas
rankTools|Rankings|排行榜|Рейтинги|ランキング|排行榜|Classements|순위|Clasificaciones
room_history|Room trends|房间发展趋势|Динамика комнаты|ルームの推移|房間發展趨勢|Tendances par salle|방 추이|Tendencias de sala
api_cpu|CPU cost|API 开销|Стоимость CPU|CPU コスト|API 開銷|Coût CPU|CPU 비용|Coste de CPU
list_api|Filter API|筛选 API|Фильтр API|API 絞り込み|篩選 API|Filtrer les API|API 필터|Filtrar API
room_rankings|Room rankings|房间数量榜|Рейтинг комнат|ルーム数順位|房間數量榜|Classement des salles|방 수 순위|Clasificación por salas
player_rooms|Player territory|玩家房间分布|Территория игрока|領地|玩家房間分布|Territoire|플레이어 영토|Territorio
pvp_rankings|PvP rankings|PvP 伤害榜|Рейтинг PvP|PvP ランキング|PvP 傷害榜|Classement PvP|PvP 순위|Clasificación PvP
player_battles|Battle replays|玩家交战回放|Повторы боёв|戦闘リプレイ|玩家交戰回放|Revoir les combats|전투 다시 보기|Repeticiones
refresh_data|Refresh data|同步数据|Обновить данные|データ更新|同步資料|Actualiser les données|데이터 동기화|Actualizar datos
account_ranks|Season ranks|赛季排名|Рейтинг сезона|シーズン順位|賽季排名|Classement saisonnier|시즌 순위|Puestos de temporada
room_activity|Activity ranking|玩家发展排行|Активность|活動順位|玩家發展排行|Classement par activité|활동 순위|Clasificación por actividad
invasion_setup|Invasion setup|入侵模拟配置|Настройка вторжения|侵攻設定|入侵模擬設定|Préparer l’invasion|침공 설정|Preparar invasión
simulate_invasion|Simulate invasion|模拟入侵|Моделировать вторжение|侵攻シミュレーション|模擬入侵|Simuler l’invasion|침공 시뮬레이션|Simular invasión
room_map|Room map|房间布局|Карта комнаты|ルームマップ|房間佈局|Plan de salle|방 지도|Mapa de sala
search_players|Find players|搜索玩家|Найти игрока|プレイヤー検索|搜尋玩家|Chercher un joueur|플레이어 검색|Buscar jugadores
terminals|Active terminals|可用终端|Терминалы|ターミナル一覧|可用終端|Terminaux actifs|활성 터미널|Terminales activos
transport_cost|Freight estimate|运费估算|Стоимость доставки|輸送費の見積もり|運費估算|Estimation du transport|운송비 예상|Coste de envío
market_quotes|Quotes|物资行情|Котировки|相場|物資行情|Cotations|시세|Cotizaciones
order_book|Order book|买卖盘口|Стакан|板情報|委買委賣|Carnet d’ordres|호가창|Libro de órdenes
market_chart|Studies|走势和技术指标|Индикаторы|テクニカル指標|走勢和技術指標|Indicateurs|기술적 지표|Indicadores
sale_picks|Sale ideas|推荐出售的物资|Идеи для продажи|売却候補|建議出售物資|Ventes suggérées|판매 추천|Ventas sugeridas
recipe|Input cost|加工成本|Себестоимость|加工費|加工成本|Coût de production|가공 비용|Coste de producción
ledger|Transactions|交易流水|Операции|取引履歴|交易紀錄|Transactions|거래 내역|Transacciones
finance_summary|Cash flow & profit|收支和利润|Доход и прибыль|収支と利益|收支和利潤|Trésorerie et profit|수지 및 이익|Flujo y beneficio
inbox|Inbox|私信列表|Входящие|受信箱|私訊清單|Boîte de réception|받은 쪽지|Bandeja de entrada
conversation|Conversation|读取私信|Диалог|会話|讀取私訊|Conversation|대화|Conversación
trade|Buy or sell|买入或卖出|Купить или продать|売買|買入或賣出|Acheter ou vendre|매수 또는 매도|Comprar o vender
place_order|Limit order|提交限价委托|Лимитная заявка|指値注文|送出限價委託|Ordre limité|지정가 주문|Orden limitada
send_message|Send message|发送私信|Отправить сообщение|メッセージ送信|傳送私訊|Envoyer un message|쪽지 보내기|Enviar mensaje
mcpSetup|Connect|接入配置|Подключение|接続|連線設定|Connexion|연결|Conexión
mcpTry|Try it|试运行|Выполнить|実行|試用|Essayer|실행|Probar
mcpClient|Client|客户端|Клиент|クライアント|用戶端|Client|클라이언트|Cliente
mcpGeneric|Generic|通用|Другие|汎用|通用|Autre|일반|General
mcpError|Operation failed. Check access and snapshot times.|操作未完成，请检查访问权限和快照时间。|Ошибка. Проверьте доступ и время снимка.|アクセス権と更新日時を確認してください。|操作失敗，請檢查權限及快照時間。|Vérifiez les droits et la date des données.|권한과 데이터 시간을 확인하세요.|Revisa el acceso y las fechas de los datos.
mcpStdio|The client launches a local process on demand. No service or port required.|客户端按需启动本地进程，无需安装服务或开放端口。|Клиент сам запускает процесс без службы и порта.|クライアントが必要時に起動します。サービスやポートは不要です。|用戶端按需啟動本機程序，無需服務或連接埠。|Le client lance le processus à la demande, sans service ni port.|클라이언트가 필요할 때 실행합니다. 서비스나 포트가 필요 없습니다.|El cliente inicia el proceso bajo demanda sin servicio ni puerto.
account_summary|Account and assets|账号与资产|Аккаунт и активы|アカウントと資産|帳號與資產|Compte et avoirs|계정 및 자산|Cuenta y activos
list_rooms|Room overview|房间概览|Обзор комнат|ルーム概要|房間概覽|Aperçu des salles|방 개요|Resumen de salas
get_room|Room details|房间详情|Сведения о комнате|ルーム詳細|房間詳情|Détail de la salle|방 정보|Detalle de sala
resource_stock|Resource inventory|物资库存|Запасы|資源在庫|物資庫存|Ressources|자원 재고|Inventario
search_api|Search API|搜索 API|Поиск API|API 検索|搜尋 API|Rechercher une API|API 검색|Buscar API
get_api|API details|文档详情|Сведения об API|API 詳細|文件詳情|Détail de l’API|API 상세|Detalle de API
account_summaryHelp|Credits, CPU limit, GCL and Power points, pixels, access keys and CPU unlocks.|读取余额、CPU 上限、GCL 和 Power 积分、像素、访问密钥和 CPU 解锁数量。|Баланс, лимит CPU, очки GCL и Power, пиксели, ключи и разблокировки CPU.|残高、CPU 上限、GCL と Power ポイント、ピクセル、キー、CPU 解放数。|讀取餘額、CPU 上限、GCL 與 Power 點數、像素、存取金鑰及 CPU 解鎖數量。|Solde, limite CPU, points GCL et Power, pixels, clés et déblocages CPU.|잔액, CPU 한도, GCL 및 Power 점수, 픽셀, 키와 CPU 잠금 해제 수량.|Saldo, límite de CPU, puntos GCL y Power, píxeles, claves y desbloqueos.
list_roomsHelp|List owned and reserved rooms with RCL, units, energy and ramparts.|列出主房和预订房的等级、单位、能量和护盾数据。|Уровни, юниты, энергия и укрепления своих и занятых комнат.|所有・予約ルームのレベル、ユニット、エネルギー、防壁。|列出自有與預訂房間的等級、單位、能量及防壁。|Niveau, unités, énergie et remparts des salles possédées et réservées.|소유 및 예약 방의 레벨, 유닛, 에너지, 방벽을 표시합니다.|Nivel, unidades, energía y defensas de salas propias y reservadas.
get_roomHelp|Enter a room name from list_rooms to inspect its structures and inventory.|用 list_rooms 返回的房间名查询建筑数量和库存。|Укажите комнату из list_rooms для просмотра строений и запасов.|list_rooms のルーム名で建物数と在庫を表示。|用 list_rooms 回傳的房間名稱查詢建築數量與庫存。|Entrez une salle de list_rooms pour ses bâtiments et stocks.|list_rooms의 방 이름으로 건물과 재고를 조회합니다.|Introduce una sala de list_rooms para ver estructuras e inventario.
resource_stockHelp|Total in storage and terminals for rooms with an active terminal. Use energy or X, for example.|按资源 ID 汇总有可用终端的房间中仓库和终端的库存，例如 energy 或 X。|Сумма на складах и терминалах комнат с активным терминалом. Пример — energy или X.|稼働中のターミナルがある部屋の倉庫とターミナルの合計。例は energy、X。|依資源 ID 加總有可用終端之房間的倉庫與終端庫存，例如 energy 或 X。|Stock des salles avec terminal actif, entrepôt compris. Exemple — energy ou X.|활성 터미널이 있는 방의 창고와 터미널 재고 합계입니다. 예시는 energy 또는 X입니다.|Existencias de almacén y terminal en salas con terminal activo. Ejemplos — energy o X.
search_apiHelp|Search API names and text. Up to 15 results.|搜索名称和正文，最多返回 15 条。|Поиск в названиях и тексте, до 15 результатов.|名前と本文を検索。最大 15 件。|搜尋名稱與內文，最多 15 筆。|Recherche dans les noms et le texte, 15 résultats maximum.|이름과 본문에서 최대 15개 결과를 찾습니다.|Busca nombres y texto. Hasta 15 resultados.
get_apiHelp|Use an ID from search_api to read the signature, CPU cost and examples.|输入 search_api 返回的完整 ID，查看签名、CPU 开销和示例。|Введите ID из search_api для просмотра сигнатуры, затрат CPU и примеров.|search_api の ID でシグネチャ、CPU コスト、例を表示。|輸入 search_api 傳回的完整 ID，查看簽名、CPU 成本及範例。|Entrez un ID de search_api pour la signature, le coût CPU et des exemples.|search_api의 ID로 시그니처, CPU 비용과 예제를 확인합니다.|Usa el ID de search_api para ver firma, coste de CPU y ejemplos.
mcpCommand|Launch command|启动命令|Команда|起動コマンド|啟動命令|Commande|시작 명령|Comando
mcpArg|Argument|参数|Аргумент|引数|參數|Argument|인수|Argumento
mcpName|Name|名称|Имя|名前|名稱|Nom|이름|Nombre
mcpHarness|In Plugins → Connectors, add an MCP server. Enter each argument separately.|在「插件 → 连接器」中添加 MCP 服务器。本地命令的每个参数单独填一行。|Добавьте сервер в разделе плагинов и подключений. Аргументы вводите по одному.|プラグイン → コネクターで MCP サーバーを追加。引数は個別に入力します。|在「外掛程式 → 連接器」新增 MCP 伺服器，每個參數單獨填一行。|Dans Plugins → Connecteurs, ajoutez un serveur MCP. Saisissez chaque argument séparément.|플러그인 → 커넥터에서 MCP 서버를 추가하고 인수를 개별 입력하세요.|En Plugins → Conectores, añade un servidor MCP. Introduce cada argumento por separado.
startup|Launch at Windows sign-in|开机自启|Запуск при входе в Windows|Windows ログイン時に起動|開機自動啟動|Lancer à l’ouverture de session Windows|Windows 로그인 시 실행|Iniciar al entrar en Windows
startupError|Could not access Windows startup settings.|无法访问 Windows 启动设置。|Настройки автозапуска недоступны.|自動起動の設定にアクセスできません。|無法存取 Windows 啟動設定。|Paramètres de démarrage inaccessibles.|시작 설정에 접근할 수 없습니다.|No se pudo acceder al inicio automático.
startMinimized|Start minimized|启动时最小化|Запускать свёрнутым|最小化して起動|啟動時最小化|Démarrer réduit|최소화하여 시작|Iniciar minimizado
tray|Close to system tray|关闭窗口时最小化到托盘|Сворачивать в трей при закрытии|閉じるときトレイに格納|關閉視窗時縮小至系統匣|Réduire dans la zone de notification|닫을 때 트레이로 최소화|Minimizar a la bandeja al cerrar
trayHint|Click the tray icon to reopen. Right-click to quit.|单击托盘图标恢复窗口，右键菜单可退出。|Щёлкните значок для открытия. Выход через контекстное меню.|クリックで復元、右クリックで終了できます。|點選圖示可還原視窗，右鍵選單可結束。|Cliquez sur l’icône pour restaurer. Clic droit pour quitter.|아이콘을 클릭해 복원하고 우클릭해 종료합니다.|Haz clic para restaurar. Clic derecho para salir.
notify|New message notifications|新私信通知|Уведомления о сообщениях|新着メッセージ通知|新私訊通知|Notifications des messages|새 메시지 알림|Notificaciones de mensajes
notifyHint|Every 30 seconds while signed in. Previews may appear on your lock screen.|登录后每 30 秒检查一次。开启预览后，锁屏也可能显示私信。|Проверка каждые 30 с после входа. Предпросмотр может быть виден на экране блокировки.|ログイン中は30秒ごとに確認します。ロック画面にもプレビューが表示される場合があります。|登入後每 30 秒檢查一次。預覽可能出現在鎖定畫面。|Vérification toutes les 30 s après connexion. Les aperçus peuvent apparaître sur l’écran verrouillé.|로그인 중 30초마다 확인합니다. 잠금 화면에도 미리보기가 표시될 수 있습니다.|Se comprueba cada 30 s con la sesión iniciada. La vista previa puede aparecer en la pantalla de bloqueo.
showSender|Show sender name|显示发送者名称|Показывать имя отправителя|送信者名を表示|顯示寄件者名稱|Afficher le nom de l’expéditeur|보낸 사람 표시|Mostrar el remitente
showPreview|Show message preview|显示消息预览|Показывать текст сообщения|メッセージのプレビューを表示|顯示訊息預覽|Afficher un aperçu du message|메시지 미리보기 표시|Mostrar vista previa del mensaje
toastExample|Sample message|示例私信|Пример сообщения|サンプルメッセージ|範例私訊|Exemple de message|예시 메시지|Mensaje de ejemplo
testNotification|Test notification|测试通知|Проверить уведомления|通知をテスト|測試通知|Tester les notifications|알림 테스트|Probar notificación
testHint|Uses a sample message on this device only.|仅在本机使用示例私信。|На этом устройстве будет показано тестовое сообщение.|この端末だけでサンプルを表示します。|僅在本機使用範例私訊。|Utilise un exemple local sur cet appareil.|이 기기에서만 예시 메시지를 사용합니다.|Usa un mensaje de prueba solo en este dispositivo.
exampleMessage|Test message. Your notification preview works.|这是一条测试私信，消息预览已开启。|Тестовое сообщение. Предпросмотр включён.|テストメッセージです。プレビューが有効です。|這是一則測試私訊，訊息預覽已開啟。|Message de test. L’aperçu est activé.|테스트 메시지입니다. 미리보기가 켜져 있습니다.|Mensaje de prueba. La vista previa está activa.
toastSent|Sent to Windows. Check your notification settings if it is hidden.|已提交给 Windows。若未显示，请检查系统通知设置。|Передано Windows. Проверьте настройки уведомлений, если оно не видно.|Windows に送信しました。表示されない場合は通知設定をご確認ください。|已傳送至 Windows。若未顯示，請檢查系統通知設定。|Envoyé à Windows. Vérifiez les paramètres de notification si rien ne s’affiche.|Windows에 전달했습니다. 보이지 않으면 알림 설정을 확인하세요.|Enviada a Windows. Si no aparece, revisa la configuración de notificaciones.
toastFailed|Could not send a desktop notification.|无法发送桌面通知。|Не удалось отправить уведомление.|通知を送信できませんでした。|無法傳送桌面通知。|Impossible d’envoyer la notification.|데스크톱 알림을 보내지 못했습니다.|No se pudo enviar la notificación.
autoCheck|Automatic update checks|自动检查更新间隔|Интервал проверки обновлений|更新の自動確認間隔|自動檢查更新間隔|Fréquence de recherche des mises à jour|자동 업데이트 확인 간격|Frecuencia de búsqueda de actualizaciones
updateHint|Checks GitHub while the app is running. Select the version in the title bar to download.|运行期间检查 GitHub。发现新版后，点击左上角的版本号前往下载。|Пока приложение запущено, оно проверяет GitHub. Нажмите версию в заголовке для загрузки.|起動中に GitHub を確認します。左上のバージョン番号からダウンロードできます。|執行期間檢查 GitHub。點選左上角的版本號前往下載。|Vérifie GitHub quand l’application est ouverte. Cliquez sur la version en haut à gauche pour la télécharger.|실행 중 GitHub를 확인합니다. 왼쪽 위 버전을 눌러 다운로드하세요.|Busca en GitHub mientras la aplicación está abierta. Pulsa la versión de la barra superior para descargarla.
manualOnly|Manual only|仅手动|Только вручную|手動のみ|僅手動|Manuellement|수동으로만|Solo manualmente
properties|Properties|属性|Свойства|プロパティ|屬性|Propriétés|속성|Propiedades
methods|Methods|方法|Методы|メソッド|方法|Méthodes|메서드|Métodos
openApp|Show Screeps PowerToys|打开 Screeps PowerToys|Открыть Screeps PowerToys|Screeps PowerToys を表示|開啟 Screeps PowerToys|Afficher Screeps PowerToys|Screeps PowerToys 열기|Mostrar Screeps PowerToys
quit|Quit|退出|Выйти|終了|結束|Quitter|종료|Salir
messageAlert|You have a new Screeps message.|你收到了新的 Screeps 私信。|Новое сообщение в Screeps.|Screeps の新着メッセージがあります。|你有新的 Screeps 私訊。|Nouveau message sur Screeps.|새 Screeps 메시지가 있습니다.|Tienes un mensaje nuevo de Screeps.
trayError|System tray unavailable.|无法启用系统托盘。|Трей недоступен.|トレイが利用できません。|無法使用系統匣。|Zone de notification indisponible.|트레이를 사용할 수 없습니다.|Bandeja no disponible.
searchDocs|Search API|搜索 API|Поиск по API|API を検索|搜尋 API|Rechercher|API 검색|Buscar API
officialDocs|Official docs|官方原文|Оригинал|公式資料|官方原文|Documentation officielle|공식 문서|Documentación oficial
object|Object|对象|Объект|オブジェクト|物件|Objet|객체|Objeto
methodName|Method|方法|Метод|メソッド|方法|Méthode|메서드|Método
property|Property|属性|Свойство|プロパティ|屬性|Propriété|속성|Propiedad
cpuMinimal|Negligible CPU|CPU 开销极小|Незначительная нагрузка на CPU|CPU 負荷 ごく小|CPU 開銷極小|CPU négligeable|CPU 부담 미미|CPU insignificante
cpuLow|Low CPU|CPU 开销低|Низкая нагрузка на CPU|CPU 負荷 低|CPU 開銷低|CPU faible|CPU 부담 낮음|CPU bajo
cpuMedium|Medium CPU|CPU 开销中等|Средняя нагрузка на CPU|CPU 負荷 中|CPU 開銷中等|CPU modéré|CPU 부담 보통|CPU medio
cpuHigh|High CPU|CPU 开销高|Высокая нагрузка на CPU|CPU 負荷 高|CPU 開銷高|CPU élevé|CPU 부담 높음|CPU alto
cpuAction|+0.2 CPU on OK|成功时 +0.2 CPU|+0,2 CPU при OK|成功時 +0.2 CPU|成功時 +0.2 CPU|+0,2 CPU si OK|성공 시 +0.2 CPU|+0,2 CPU si OK
deprecated|Deprecated|已弃用|Устарело|非推奨|已淘汰|Obsolète|사용 중단|Obsoleto
copyCode|Copy code|复制代码|Копировать код|コードをコピー|複製程式碼|Copier le code|코드 복사|Copiar código
copied|Copied|已复制|Скопировано|コピー済み|已複製|Copié|복사됨|Copiado
clearSearch|Clear search|清空搜索|Очистить поиск|検索をクリア|清除搜尋|Effacer|검색 지우기|Borrar búsqueda
devTools|Developer tools|开发工具|Разработка|開発ツール|開發工具|Développement|개발 도구|Desarrollo
script|Script|脚本|Скрипт|スクリプト|腳本|Script|스크립트|Script
scriptBranch|Branch|分支|Ветка|ブランチ|分支|Branche|브랜치|Rama
activeCode|Active|运行中|Активная|実行中|執行中|Active|활성|Activa
scriptCommit|Commit to branch|提交到分支|Записать в ветку|ブランチに反映|提交至分支|Publier sur la branche|브랜치에 반영|Publicar en la rama
scriptWarn|This updates the server branch. Active code will run in the game.|将更新服务器上的分支。运行中的分支会直接影响游戏。|Ветка обновится на сервере. Активный код запустится в игре.|サーバーのブランチを更新します。実行中のコードはゲームに反映されます。|將更新伺服器上的分支。執行中的分支會直接影響遊戲。|La branche sera mise à jour sur le serveur. Le code actif sera exécuté en jeu.|서버 브랜치가 업데이트됩니다. 활성 코드는 게임에서 실행됩니다.|Se actualizará la rama del servidor. El código activo se ejecutará en el juego.
scriptLeave|Discard your script edits and leave?|放弃未提交的脚本修改并离开？|Выйти без сохранения скрипта?|変更を破棄して戻りますか？|捨棄未提交的腳本變更並離開？|Quitter sans enregistrer le script ?|스크립트 변경 사항을 버리고 나갈까요?|¿Descartar los cambios y salir?
staleScript|This module changed on the server. Copy your edits before reloading.|服务器上的模块已更改，请复制草稿后再刷新。|Модуль изменён на сервере. Скопируйте правки перед обновлением.|サーバー上の内容が変わりました。変更をコピーしてから再読み込みしてください。|伺服器上的模組已變更，請先複製草稿再重新整理。|Le module a changé sur le serveur. Copiez vos modifications avant de recharger.|서버 모듈이 변경되었습니다. 새로 고치기 전에 수정 내용을 복사하세요.|El módulo cambió en el servidor. Copia tus cambios antes de recargar.
console|Console|控制台|Консоль|コンソール|控制台|Console|콘솔|Consola
logs|Logs|日志|Журнал|ログ|日誌|Journaux|로그|Registros
quickLimit|One-click API limit approval|一键确认解除 API 限流|Быстрое снятие лимитов API|API 制限をワンクリックで解除|一鍵確認解除 API 限流|Levée des limites API en un clic|한 번에 API 제한 해제|Quitar límites de API en un clic
quickLimitHelp|When limited, open the Screeps approval page automatically. Click Proceed there once to confirm.|遇到限流时自动显示官方确认页，点击一次 Proceed 即可确认。同一轮限流只弹出一次。|При ограничении автоматически открывается страница Screeps. Для подтверждения нажмите Proceed.|制限時に公式の確認画面を自動で開きます。Proceed を押して確認してください。|遇到限流時自動顯示官方確認頁，點選 Proceed 即可確認。同一輪只彈出一次。|En cas de limite, ouvrir automatiquement la page de Screeps. Cliquez sur Proceed pour confirmer.|제한 시 공식 확인 창이 자동으로 열립니다. Proceed를 눌러 승인하세요.|Abre automáticamente la página de Screeps al llegar al límite. Pulsa Proceed para confirmar.
liftLimit|Lift API limits|解除 API 限流|Снять лимиты API|API 制限を解除|解除 API 限流|Lever les limites API|API 제한 해제|Quitar límites de API
limitHelp|Confirm on the official Screeps page to lift limits for this token for two hours. You can also wait for the limit to reset.|在下方 Screeps 官方页面确认，可为当前令牌解除两小时限流。也可以等待限额恢复。|Подтвердите на странице Screeps, чтобы снять лимиты токена на два часа, или дождитесь сброса.|Screeps 公式ページで確認すると、このトークンの制限が2時間解除されます。リセットを待つこともできます。|在下方 Screeps 官方頁面確認，可為目前權杖解除兩小時限流。也可以等待額度恢復。|Confirmez sur la page de Screeps pour lever les limites du jeton pendant deux heures ou attendez leur réinitialisation.|Screeps 공식 페이지에서 확인하면 현재 토큰의 제한이 2시간 동안 해제됩니다. 초기화까지 기다릴 수도 있습니다.|Confirma en Screeps para quitar los límites del token durante dos horas o espera a que se restablezcan.
streamLive|Live|实时|В эфире|ライブ|即時|En direct|실시간|En directo
linking|Connecting…|连接中…|Подключение…|接続中…|連線中…|Connexion…|연결 중…|Conectando…
relink|Reconnecting…|正在重连…|Переподключение…|再接続中…|重新連線中…|Reconnexion…|다시 연결 중…|Reconectando…
streamPaused|Paused|已暂停|Пауза|一時停止|已暫停|En pause|일시 정지|En pausa
streamLimit|Room subscription limit|房间订阅已达上限|Лимит подписок|ルーム購読上限|房間訂閱已達上限|Limite de salons atteinte|방 구독 한도|Límite de suscripciones
holdTick|Pause view|暂停画面|Приостановить|表示を一時停止|暫停畫面|Suspendre la vue|화면 일시 정지|Pausar vista
goLive|Return to live|回到最新画面|В эфир|ライブに戻る|回到即時畫面|Retour au direct|실시간으로|Volver al directo
playReplay|Play replay|播放回放|Воспроизвести|再生|播放回放|Lire le replay|다시 보기 재생|Reproducir
previousTick|Previous tick|上一帧|Предыдущий тик|前のティック|上一幀|Tick précédent|이전 틱|Tick anterior
nextTick|Next tick|下一帧|Следующий тик|次のティック|下一幀|Tick suivant|다음 틱|Tick siguiente
resetZoom|Reset zoom|重置缩放|Сбросить масштаб|ズームをリセット|重設縮放|Réinitialiser le zoom|확대/축소 재설정|Restablecer zoom
recentTicks|Recent room ticks|最近收到的房间 Tick|Последние тики|直近のティック|最近收到的房間 Tick|Ticks récents|최근 틱|Ticks recientes
snapshotLabel|Snapshot|快照|Снимок|スナップショット|快照|Instantané|스냅샷|Captura
onlyErrors|Errors|错误|Ошибки|エラー|錯誤|Erreurs|오류|Errores
findLog|Search logs|搜索日志|Поиск в журнале|ログを検索|搜尋日誌|Rechercher dans les journaux|로그 검색|Buscar en registros
clearLog|Clear logs|清空日志|Очистить журнал|ログを消去|清空日誌|Effacer les journaux|로그 지우기|Borrar registros
latestLog|Jump to latest|跳到最新日志|К последней записи|最新へ|跳到最新日誌|Aller au dernier|최신 로그|Ir al último
waitLogs|Waiting for console output…|等待游戏控制台输出…|Ожидание вывода…|出力を待っています…|等待遊戲控制台輸出…|En attente de la console…|콘솔 출력 대기 중…|Esperando salida de la consola…
noLogs|No matching entries|没有匹配的日志|Совпадений нет|一致するログなし|沒有符合的日誌|Aucun résultat|일치하는 로그 없음|Sin resultados
previousCmd|Previous command|上一条命令|Предыдущая команда|前のコマンド|上一條指令|Commande précédente|이전 명령|Comando anterior
cmdRun|Run|执行|Выполнить|実行|執行|Exécuter|실행|Ejecutar
cmdHelp|Runs in the game on this shard. ↑ ↓ history|直接在当前分片的游戏中执行。↑ ↓ 切换历史命令|Выполняется в игре на этом шарде. ↑ ↓ история|このシャードのゲーム内で実行します。↑ ↓ 履歴|直接在目前分片的遊戲中執行。↑ ↓ 歷史指令|Exécution en jeu sur ce shard. ↑ ↓ historique|현재 샤드에서 실행합니다. ↑ ↓ 기록|Se ejecuta en el juego en este shard. ↑ ↓ historial
demoCommand|Demo only · Try Game.time|仅演示，可试用 Game.time|Демо · Попробуйте Game.time|デモ専用 · Game.time|僅示範，可試用 Game.time|Démo · Essayez Game.time|데모 전용 · Game.time|Demo · Prueba Game.time
findKey|Find a key or path|搜索键名或路径|Найти ключ или путь|キーまたはパスを検索|搜尋鍵名或路徑|Rechercher une clé ou un chemin|키 또는 경로 검색|Buscar clave o ruta
moreKeys|More keys|展开更多|Ещё ключи|もっと表示|展開更多|Plus de clés|더 보기|Más claves
pickKey|Select a Memory entry to inspect its JSON.|选择左侧节点，查看和编辑 JSON。|Выберите элемент Memory для просмотра JSON.|左から項目を選び、JSON を表示します。|選擇左側節點，檢視與編輯 JSON。|Choisissez une entrée pour afficher son JSON.|왼쪽에서 항목을 선택해 JSON을 확인하세요.|Selecciona una entrada para ver su JSON.
keyReadOnly|Read-only path|此路径仅可查看|Только чтение|読み取り専用|此路徑僅供檢視|Lecture seule|읽기 전용|Solo lectura
jsonInvalid|Invalid or unsafe JSON|JSON 无效或含不安全的值|Недопустимый JSON|無効な JSON|JSON 無效或含不安全的值|JSON non valide|잘못된 JSON|JSON no válido
reviewEdit|Review change|核对修改|Проверить|変更を確認|核對修改|Vérifier|변경 검토|Revisar cambio
confirmEdit|Replace the value above with this JSON?|用下方 JSON 替换上方原值？|Заменить значение выше этим JSON?|上の値を下の JSON で置き換えますか？|用下方 JSON 取代上方原值？|Remplacer la valeur par le JSON ci-dessous ?|위 값을 아래 JSON으로 바꿀까요?|¿Reemplazar el valor anterior por este JSON?
undoEdit|Discard edits|撤销修改|Отменить изменения|変更を破棄|復原修改|Annuler les modifications|변경 취소|Descartar cambios
memoryQueued|Submitted. Refresh after the next tick to verify.|已提交，下个 Tick 后刷新核对。|Отправлено. Обновите после следующего тика.|送信済み。次のティック後に更新して確認してください。|已提交，下個 Tick 後重新整理核對。|Envoyé. Actualisez après le prochain tick.|제출됨. 다음 틱 후 새로 고침하세요.|Enviado. Actualiza tras el próximo tick.
staleMemory|This value changed in the game. Refresh before editing again.|游戏内的值已改变，请刷新后重新编辑。|Значение изменилось. Обновите данные.|値が変わりました。更新してください。|遊戲內的值已改變，請重新整理後再編輯。|Valeur modifiée en jeu. Actualisez avant de réessayer.|게임 값이 변경되었습니다. 새로 고침하세요.|El valor cambió en el juego. Actualiza antes de editar.
memoryForm|Form|表单|Форма|フォーム|表單|Formulaire|양식|Formulario
roomsWorld|World|世界|Мир|ワールド|世界|Monde|세계|Mundo
marketPrices|Quotes|行情|Котировки|相場|行情|Cotations|시세|Cotizaciones
personalData|Personal data|个人数据|Мои данные|個人データ|個人資料|Données personnelles|개인 데이터|Datos personales
mapLayer|Map layer|地图图层|Слой карты|マップレイヤー|地圖圖層|Couche de carte|지도 레이어|Capa del mapa
mapOwners|Room control|房间归属|Контроль комнат|ルームの支配|房間歸屬|Contrôle des salles|방 소유권|Control de salas
mapMinerals|Minerals|矿物分布|Минералы|鉱物分布|礦物分佈|Minéraux|광물 분포|Minerales
mapNodes|Terminal network|终端网络|Сеть терминалов|ターミナル網|終端網路|Réseau de terminaux|터미널 네트워크|Red de terminales
mapDensity|Density|丰度|Плотность|密度|豐度|Densité|밀도|Densidad
density1|Low|低|Низкая|低|低|Faible|낮음|Baja
density2|Moderate|中|Средняя|中|中|Moyenne|보통|Moderada
density3|High|高|Высокая|高|高|Élevée|높음|Alta
density4|Ultra|超高|Сверхвысокая|超高|超高|Très élevée|매우 높음|Muy alta
mineralH|Hydrogen|氢|Водород|水素|氫|Hydrogène|수소|Hidrógeno
mineralO|Oxygen|氧|Кислород|酸素|氧|Oxygène|산소|Oxígeno
mineralZ|Zynthium|Zynthium|Зинтиум|Zynthium|Zynthium|Zynthium|Zynthium|Zynthium
mineralL|Lemergium|Lemergium|Лемергиум|Lemergium|Lemergium|Lemergium|Lemergium|Lemergium
mineralU|Utrium|Utrium|Утриум|Utrium|Utrium|Utrium|Utrium|Utrium
mineralK|Keanium|Keanium|Кеаниум|Keanium|Keanium|Keanium|Keanium|Keanium
mineralX|Catalyst|催化剂|Катализатор|触媒|催化劑|Catalyseur|촉매|Catalizador
roomNone|None|无|Нет|なし|無|Aucun|없음|Ninguno
roomReservation|Reservation|预订玩家|Бронь|予約|預訂玩家|Réservation|예약|Reserva
roomSign|Sign|签名|Надпись|署名|簽名|Signature|서명|Firma
roomPower|Power enabled|Power 已启用|Энергия Power|Power 有効|Power 已啟用|Power activé|Power 활성화|Power activo
roomYes|Yes|是|Да|はい|是|Oui|예|Sí
roomNo|No|否|Нет|いいえ|否|Non|아니요|No
roomLevel|Level|等级|Уровень|レベル|等級|Niveau|레벨|Nivel
roomDowngrade|Downgrade in|距降级|До понижения|降格まで|距降級|Rétrogradation dans|강등까지|Descenso en
roomSafeModes|Safe modes available|安全模式次数|Доступно защит|セーフモード残数|安全模式次數|Modes sûrs disponibles|안전 모드 횟수|Modos seguros disponibles
roomLife|Time to live|剩余寿命|Осталось жизни|残り寿命|剩餘壽命|Durée de vie restante|남은 수명|Vida restante
roomFatigue|Fatigue|疲劳值|Усталость|疲労|疲勞值|Fatigue|피로도|Fatiga
roomCarry|Carry|携带|Груз|所持品|攜帶|Chargement|소지품|Carga
roomView|View / Pan|查看 / 平移|Просмотр и перемещение|表示・移動|檢視 / 平移|Voir / déplacer|보기 / 이동|Ver / desplazar
roomFlag|Create flag|创建旗帜|Создать флаг|旗を作成|建立旗幟|Créer un drapeau|깃발 만들기|Crear bandera
roomConstruct|Construct|建造|Строительство|建設|建造|Construire|건설|Construir
roomSite|Place construction site|放置工地|Разместить стройплощадку|建設予定地を設置|放置工地|Placer un chantier|건설 현장 배치|Colocar obra
roomBuildProgress|Construction progress|建造进度|Ход строительства|建設進捗|建造進度|Avancement|건설 진행률|Progreso de la obra
roomPick|Choose a tile|选择地块|Выберите клетку|マスを選択|選擇地塊|Choisir une case|타일 선택|Elige una casilla
roomAvailable|Available|可建|Доступно|建設可能|可建|Disponible|가능|Disponible
flagPrimary|Color|主色|Цвет|メインカラー|主色|Couleur|기본 색상|Color
flagSecondary|Secondary color|副色|Второй цвет|サブカラー|副色|Couleur secondaire|보조 색상|Color secundario
roomCancel|Cancel|取消|Отмена|キャンセル|取消|Annuler|취소|Cancelar
roomLimit|Unavailable in this room.|当前房间无法建造此设施。|Здесь строительство недоступно.|この部屋には建設できません。|目前房間無法建造此設施。|Construction indisponible ici.|이 방에서는 건설할 수 없습니다.|No puedes construir aquí.
roomSpot|Cannot place here. Choose another tile.|此处无法放置，请换一个地块。|Выберите другую клетку.|別のマスを選んでください。|此處無法放置，請換一個地塊。|Choisissez une autre case.|다른 타일을 선택하세요.|Elige otra casilla.
roomNameTaken|Name already in use.|名称已被占用。|Имя уже занято.|この名前は使用中です。|名稱已被使用。|Nom déjà utilisé.|이미 사용 중인 이름입니다.|Nombre en uso.
roomPlaced|Placement accepted.|放置请求已受理。|Запрос принят.|設置を受け付けました。|放置請求已受理。|Placement accepté.|배치가 승인되었습니다.|Solicitud aceptada.
build_extension|Extension|扩展|Расширение|エクステンション|擴充|Extension|확장 시설|Extensión
usage_extension|Adds energy capacity for spawning creeps.|增加孵化可用的能量容量。|Увеличивает запас энергии для создания крипов.|クリープ生成用のエネルギー容量を増やす。|增加孵化可用的能量容量。|Augmente la réserve pour créer des creeps.|생성용 에너지 용량을 늘립니다.|Aumenta la capacidad de energía para crear creeps.
build_road|Road|道路|Дорога|道路|道路|Route|도로|Carretera
usage_road|Reduces movement cost. Needs repairs.|降低移动消耗，需要维护。|Ускоряет движение. Требует ремонта.|移動コストを軽減。修理が必要。|降低移動消耗，需要維護。|Réduit le coût des déplacements. À entretenir.|이동 비용을 줄이며 수리가 필요합니다.|Reduce el coste de movimiento. Requiere reparación.
build_constructedWall|Wall|城墙|Стена|壁|城牆|Mur|장벽|Muro
usage_constructedWall|Blocks movement for all creeps.|阻挡所有 creep 通行。|Блокирует путь всем крипам.|すべてのクリープの移動を遮る。|阻擋所有 creep 通行。|Bloque tous les creeps.|모든 크립의 이동을 막습니다.|Bloquea el paso de todos los creeps.
build_rampart|Rampart|壁垒|Укрепление|防壁|壁壘|Rempart|방벽|Baluarte
usage_rampart|Protects units and buildings on this tile.|保护同一地块上的单位和建筑。|Защищает крипов и здания на клетке.|同じマスのユニットと建物を守る。|保護同一地塊上的單位和建築。|Protège les unités et bâtiments de la case.|같은 타일의 유닛과 건물을 보호합니다.|Protege unidades y edificios de esta casilla.
build_tower|Tower|防御塔|Башня|タワー|防禦塔|Tour|타워|Torre
usage_tower|Attacks, heals and repairs within the room.|在房间内攻击、治疗或维修。|Атакует, лечит и ремонтирует в комнате.|部屋内の攻撃・回復・修理を行う。|在房間內攻擊、治療或維修。|Attaque, soigne et répare dans la salle.|방 안에서 공격, 치료, 수리를 합니다.|Ataca, cura y repara en la sala.
build_container|Container|容器|Контейнер|コンテナ|容器|Conteneur|컨테이너|Contenedor
usage_container|Holds 2,000 resources. Needs repairs.|可存放 2,000 单位资源，需要维护。|Хранит 2 000 ресурсов. Требует ремонта.|資源を2,000保管。修理が必要。|可存放 2,000 單位資源，需要維護。|Stocke 2 000 ressources. À entretenir.|자원 2,000개를 저장하며 수리가 필요합니다.|Guarda 2.000 recursos. Requiere reparación.
build_storage|Storage|仓库|Склад|倉庫|倉庫|Entrepôt|창고|Almacén
usage_storage|Stores up to 1,000,000 resources.|可存放 1,000,000 单位资源。|Хранит до 1 000 000 ресурсов.|資源を最大1,000,000保管。|可存放 1,000,000 單位資源。|Stocke jusqu’à 1 000 000 de ressources.|자원을 최대 1,000,000개 저장합니다.|Guarda hasta 1.000.000 de recursos.
build_link|Link|能量传送器|Передатчик|リンク|能量傳送器|Relais|링크|Enlace
usage_link|Sends energy to another link in the room.|向房间内的其他传送器输送能量。|Передаёт энергию по комнате.|部屋内の他のリンクに送電する。|向房間內的其他傳送器輸送能量。|Transmet de l’énergie à un autre relais de la salle.|같은 방의 다른 링크로 에너지를 보냅니다.|Envía energía a otro enlace de la sala.
build_extractor|Extractor|采矿器|Экстрактор|採掘機|採礦器|Extracteur|추출기|Extractor
usage_extractor|Place on a mineral to enable mining.|放在矿物上以开采矿物。|Установите на месторождении для добычи.|鉱床の上に置いて採掘を可能にする。|放在礦物上以開採礦物。|À placer sur un gisement pour l’exploiter.|광물 위에 배치해 채굴합니다.|Se coloca sobre un yacimiento para extraer minerales.
build_lab|Lab|实验室|Лаборатория|研究所|實驗室|Laboratoire|연구소|Laboratorio
usage_lab|Synthesizes compounds and boosts creeps.|合成化合物并强化 creep。|Синтезирует соединения и усиливает крипов.|化合物を合成しクリープを強化する。|合成化合物並強化 creep。|Synthétise des composés et améliore les creeps.|화합물을 합성하고 크립을 강화합니다.|Sintetiza compuestos y potencia creeps.
build_terminal|Terminal|终端|Терминал|ターミナル|終端|Terminal|터미널|Terminal
usage_terminal|Trades and ships resources between rooms.|用于市场交易和跨房间运输。|Обеспечивает торговлю и отправку ресурсов.|取引と部屋間の輸送を行う。|用於市場交易和跨房間運輸。|Permet le commerce et les envois entre salles.|거래 및 방 간 운송에 사용합니다.|Comercia y envía recursos entre salas.
build_factory|Factory|工厂|Фабрика|工場|工廠|Usine|공장|Fábrica
usage_factory|Processes resources into commodities.|将资源加工成商品。|Производит товары из ресурсов.|資源を商品に加工する。|將資源加工成商品。|Transforme les ressources en produits.|자원을 상품으로 가공합니다.|Transforma recursos en productos.
build_spawn|Spawn|孵化器|Инкубатор|スポーン|孵化器|Générateur|생성소|Generador
usage_spawn|Creates creeps using room energy.|消耗房间能量孵化 creep。|Создаёт крипов за энергию комнаты.|部屋のエネルギーでクリープを生成する。|消耗房間能量孵化 creep。|Crée des creeps avec l’énergie de la salle.|방 에너지로 크립을 생성합니다.|Crea creeps con la energía de la sala.
build_observer|Observer|观察者|Наблюдатель|観測所|觀察者|Observateur|관측소|Observador
usage_observer|Provides vision of distant rooms.|为脚本提供远处房间的视野。|Даёт обзор далёких комнат.|離れた部屋の視界を得る。|為腳本提供遠處房間的視野。|Donne de la visibilité sur les salles éloignées.|먼 방의 시야를 확보합니다.|Permite observar salas lejanas.
build_powerSpawn|Power Spawn|Power 孵化器|Силовой инкубатор|パワースポーン|Power 孵化器|Générateur de puissance|파워 생성소|Generador de poder
usage_powerSpawn|Processes power and spawns power creeps.|处理 Power 并孵化 Power Creep。|Обрабатывает силу и создаёт силовых крипов.|パワーを処理しパワークリープを生成する。|處理 Power 並孵化 Power Creep。|Traite le power et génère des power creeps.|파워를 처리하고 파워 크립을 생성합니다.|Procesa poder y crea power creeps.
build_nuker|Nuker|核弹发射井|Ракетная шахта|核ミサイル発射台|核彈發射井|Silo nucléaire|핵미사일 발사대|Silo nuclear
usage_nuker|Launches a nuke at a distant room.|向远处房间发射核弹。|Запускает ракету в другую комнату.|離れた部屋に核ミサイルを発射する。|向遠處房間發射核彈。|Lance une frappe nucléaire à distance.|먼 방으로 핵미사일을 발사합니다.|Lanza una bomba nuclear a otra sala.
roomRemoveFlag|Delete flag|删除旗帜|Удалить флаг|旗を削除|刪除旗幟|Supprimer le drapeau|깃발 삭제|Eliminar bandera
roomRemoveSite|Cancel construction|取消工地|Убрать стройплощадку|建設を中止|取消工地|Annuler le chantier|건설 취소|Cancelar obra
roomDestroy|Demolish structure|拆除建筑|Снести здание|建物を解体|拆除建築|Démolir le bâtiment|건물 철거|Demoler estructura
roomDestroyWarning|This permanently destroys the selected structure. Check the room, tile and structure before confirming.|拆除后无法撤销。请核对房间、坐标和建筑类型。|Снос необратим. Проверьте комнату, клетку и здание.|解体は元に戻せません。部屋、座標、建物を確認してください。|拆除後無法復原。請核對房間、座標和建築類型。|La démolition est irréversible. Vérifiez la salle, la case et le bâtiment.|철거는 취소할 수 없습니다. 방, 좌표, 건물을 확인하세요.|La demolición es irreversible. Comprueba la sala, la casilla y el edificio.
roomRemoveWarning|Only the selected object will be removed. This cannot be undone.|仅移除所选对象，此操作无法撤销。|Будет удалён только выбранный объект. Отменить нельзя.|選択した対象のみ削除します。元に戻せません。|僅移除所選物件，此操作無法復原。|Seul l’objet sélectionné sera supprimé. Action irréversible.|선택한 대상만 삭제되며 되돌릴 수 없습니다.|Solo se eliminará el objeto seleccionado. No se puede deshacer.
roomConfirmAgain|Click again to demolish|再点一次拆除|Нажмите ещё раз для сноса|もう一度押して解体|再點一次拆除|Recliquer pour démolir|다시 눌러 철거|Pulsa otra vez para demoler
siteHint|Click or drag to plan. Click again to deselect.|点选或拖动规划，再点一次取消该格。|Выберите клетки щелчком или перетаскиванием. Повторный щелчок снимает выбор.|クリックまたはドラッグで配置し、もう一度クリックで解除。|點選或拖曳規劃，再點一次取消該格。|Cliquez ou faites glisser. Recliquez pour désélectionner.|클릭하거나 드래그해 선택하고 다시 클릭해 해제하세요.|Haz clic o arrastra para seleccionar. Vuelve a pulsar para quitar.
siteUndo|Undo last tile|撤销上一格|Отменить последнюю клетку|最後のマスを取り消す|復原上一格|Annuler la dernière case|마지막 칸 실행 취소|Deshacer la última casilla
roomChanged|The target or room has changed. Select it again.|目标或房间状态已变化，请重新选择。|Объект или комната изменились. Выберите снова.|対象または部屋の状態が変わりました。選択し直してください。|目標或房間狀態已變更，請重新選擇。|La cible ou la salle a changé. Sélectionnez à nouveau.|대상 또는 방이 변경되었습니다. 다시 선택하세요.|El objeto o la sala ha cambiado. Vuelve a seleccionar.
roomHostile|Other players’ units are present. Demolition is unavailable.|房间内有非己方单位，暂时无法拆除。|В комнате есть чужие юниты. Снос недоступен.|他のプレイヤーのユニットがいるため解体できません。|房間內有非己方單位，暫時無法拆除。|Démolition impossible en présence d’autres unités.|다른 플레이어의 유닛이 있어 철거할 수 없습니다.|Hay unidades ajenas en la sala. No se puede demoler.
roomAwaitRemoval|Request sent. Waiting for the room to update…|请求已发送，正在等待房间更新…|Запрос отправлен. Ожидание обновления комнаты…|送信しました。部屋の更新を待っています…|請求已送出，正在等待房間更新…|Demande envoyée. En attente de la mise à jour de la salle…|요청을 보냈습니다. 방 업데이트 대기 중…|Solicitud enviada. Esperando a que se actualice la sala…
roomNameLabel|Name|名称|Имя|名前|名稱|Nom|이름|Nombre
roomBoost|Boost|强化|Усиление|強化|強化|Amélioration|강화|Mejora
nodeActive|Active|节点正常|Активен|稼働中|節點正常|Actif|활성|Activo
nodeDamage|Active · damaged|受损，仍可用|Активен · повреждён|稼働中・損傷あり|受損，仍可用|Actif · endommagé|활성 · 손상|Activo · dañado
nodeRepair|Regrowing|节点恢复中|Восстанавливается|再生中|節點恢復中|En régénération|재생 중|Regenerándose
noNode|No node|无节点|Нет узла|ノードなし|無節點|Aucun nœud|노드 없음|Sin nodo
mapAccess|Check map read permissions|请检查地图读取权限|Проверьте доступ к карте|マップの読取権限を確認|請檢查地圖讀取權限|Vérifiez les droits de lecture de la carte|지도 읽기 권한 확인|Comprueba los permisos del mapa
mapStreamError|Layout stream unavailable|布局订阅不可用|Планы недоступны|配置を取得できません|佈局訂閱無法使用|Plans indisponibles|배치를 불러올 수 없음|Planos no disponibles
zoomForLayout|Zoom to 45% to see layouts|放大到 45% 查看布局|Увеличьте до 45% для просмотра|45% まで拡大すると配置を表示|放大至 45% 查看佈局|Zoomez à 45 % pour voir les plans|45%로 확대해 배치 보기|Amplía al 45 % para ver planos
worldMap|World map|世界地图|Карта мира|ワールドマップ|世界地圖|Carte du monde|세계 지도|Mapa mundial
pinnedRooms|Pinned|置顶|Закреплённые|固定済み|置頂|Épinglées|고정됨|Fijadas
roomPin|Pin room|置顶房间|Закрепить комнату|ルームを固定|置頂房間|Épingler la salle|방 고정|Fijar sala
roomUnpin|Unpin room|取消置顶|Открепить комнату|固定を解除|取消置頂|Détacher la salle|방 고정 해제|Desfijar sala
roomNickname|Room nickname|房间昵称|Псевдоним комнаты|ルームの別名|房間暱稱|Surnom de la salle|방 별명|Alias de sala
nicknameHint|Saved on this device. Leave blank to clear.|仅保存在此设备。留空可清除昵称。|Хранится на устройстве. Очистите поле для удаления.|この端末に保存します。空欄で解除します。|僅儲存在此裝置。留空即可清除暱稱。|Stocké sur cet appareil. Videz le champ pour l’effacer.|이 기기에 저장됩니다. 빈칸으로 두면 삭제됩니다.|Se guarda en este equipo. Deja el campo vacío para borrarlo.
invasion|Invasion simulator|入侵模拟|Симулятор атаки|侵攻シミュレーション|入侵模擬|Simulation d’attaque|침공 시뮬레이션|Simulador de invasión
simLocal|Local only|仅本地|Локально|ローカルのみ|僅限本機|En local|로컬 전용|Solo local
simReload|Reload room and reset|重新读取房间并重置|Обновить комнату и сбросить|再読込してリセット|重新讀取房間並重設|Recharger et réinitialiser|방 다시 읽고 초기화|Recargar y reiniciar
simStrength|Attack preset|进攻强度|Сила атаки|攻撃設定|進攻強度|Force d’attaque|공격 강도|Intensidad
simClaim|Controller · 4|压制控制器 · 4 人|Контроллер · 4|制御妨害 · 4|壓制控制器 · 4 人|Contrôleur · 4|제어기 봉쇄 · 4|Controlador · 4
simMass|Assault · 36 (6×6)|强攻 · 36 人 (6×6)|Штурм · 36 (6×6)|強襲 · 36 (6×6)|強攻 · 36 人 (6×6)|Assaut · 36 (6×6)|강습 · 36 (6×6)|Asalto · 36 (6×6)
simGroups|Squads|分队|Отряды|分隊|分隊|Escouades|분대|Escuadras
simNewGroup|Add squad|添加分队|Добавить отряд|分隊を追加|新增分隊|Ajouter une escouade|분대 추가|Añadir escuadra
simDeleteGroup|Remove squad|删除分队|Удалить отряд|分隊を削除|刪除分隊|Retirer l’escouade|분대 삭제|Quitar escuadra
simMission|Objective|作战任务|Задача|作戦目標|作戰任務|Objectif|작전 목표|Objetivo
simBase|Attack base|打击主基地|Атака базы|本拠地攻撃|打擊主基地|Attaquer la base|기지 공격|Atacar base
simController|Block upgrades|压制控制器|Блокировка улучшений|強化阻止|壓制控制器|Bloquer les améliorations|업그레이드 차단|Bloquear mejoras
simBlocked|Upgrade block left|升级封锁剩余|Блокировка|強化停止残り|升級封鎖剩餘|Blocage restant|차단 남은 시간|Bloqueo restante
simRoute|Waypoints|进攻路线|Точки пути|経由地|進攻路線|Étapes|경유지|Ruta
simDraw|Plot route|绘制路线|Задать путь|経路を描く|繪製路線|Tracer|경로 지정|Trazar
simDone|Done|完成|Готово|完了|完成|Terminer|완료|Listo
simDropPoint|Remove waypoint|删除路点|Удалить точку|経由地を削除|刪除路點|Supprimer le point|경유지 삭제|Eliminar punto
simUndo|Undo waypoint|撤销上一点|Отменить точку|直前の点を消す|復原上一點|Annuler le point|마지막 지점 취소|Deshacer punto
simErase|Clear route|清除路线|Сбросить путь|経路を消す|清除路線|Effacer le trajet|경로 지우기|Borrar ruta
simRouteHint|Click up to 24 waypoints in order, then finish with Esc. The squad continues to its objective.|依次点击房间内的路点，最多 24 个，按 Esc 完成。分队经过路点后自动转向目标。|Выберите до 24 точек по порядку. Esc завершает путь, затем отряд идёт к цели.|室内の経由地を順に最大24点選び、Esc で完了。最後は目標へ向かいます。|依序點擊房間內的路點，最多 24 個，按 Esc 完成。分隊經過路點後自動轉向目標。|Placez jusqu’à 24 points dans l’ordre. Échap termine le tracé. L’escouade rejoint ensuite son objectif.|경유지 최대 24곳을 순서대로 클릭하고 Esc로 완료하세요. 이후 목표로 이동합니다.|Marca hasta 24 puntos en orden y pulsa Esc. Después la escuadra irá al objetivo.
simBadTile|Choose a tile inside the room, away from terrain walls.|请选择房间内部的非地形墙格。|Выберите точку внутри комнаты вне природных стен.|外周と天然の壁以外のマスを選んでください。|請選擇房間內部的非地形牆格。|Choisissez une case intérieure hors des murs naturels.|방 안의 자연 벽이 아닌 칸을 선택하세요.|Elige una casilla interior sin muro natural.
simNeedClaim|Add a CLAIM part for this mission.|压制控制器需要至少一个 CLAIM 部件。|Для этой задачи нужна часть CLAIM.|この任務には CLAIM が必要です。|壓制控制器需要至少一個 CLAIM 部件。|Cette mission nécessite une pièce CLAIM.|이 임무에는 CLAIM 부품이 필요합니다.|Esta misión requiere CLAIM.
simNoController|Choose a room with an owned or reserved controller.|请选择控制器已被占领或预定的房间。|Выберите занятый или зарезервированный контроллер.|所有または予約された部屋を選んでください。|請選擇控制器已被佔領或預訂的房間。|Choisissez un contrôleur occupé ou réservé.|소유하거나 예약한 방을 선택하세요.|Elige un controlador ocupado o reservado.
simClaimWin|With only controller squads, a successful controller attack wins.|只有压制分队时，成功攻击控制器即获胜。|Если все отряды блокируют контроллер, достаточно одной успешной атаки.|妨害分隊のみの場合、制御装置への攻撃成功で勝利。|只有壓制分隊時，成功攻擊控制器即獲勝。|Si toutes les escouades visent le contrôleur, une attaque réussie suffit.|모든 분대가 제어기를 노리면 공격 성공 시 승리합니다.|Si todas las escuadras van al controlador, basta un ataque exitoso.
simScout|Probe · 1|试探 · 1 人|Разведка · 1|偵察 · 1|試探 · 1 人|Éclaireur · 1|정찰 · 1|Sondeo · 1
simDuo|Breach · 2|拆墙 · 2 人|Прорыв · 2|突破 · 2|拆牆 · 2 人|Percée · 2|돌파 · 2|Brecha · 2
simQuad|Quad · 4|远程方阵 · 4 人|Квад · 4|クアッド · 4|遠程方陣 · 4 人|Carré · 4|사각 대형 · 4|Cuadro · 4
simSiege|Siege · 4|攻坚 · 4 人|Осада · 4|攻城 · 4|攻堅 · 4 人|Siège · 4|공성 · 4|Asedio · 4
simElite|Elite · 6|精锐 · 6 人|Элита · 6|精鋭 · 6|精銳 · 6 人|Élite · 6|정예 · 6|Élite · 6
simCustom|Custom|自定义|Свой состав|カスタム|自訂|Sur mesure|사용자 지정|Personalizada
simAttackers|Attackers|进攻队伍|Атакующие|攻撃部隊|進攻隊伍|Assaillants|공격대|Atacantes
simAdd|Add creep|添加 Creep|Добавить крипа|クリープを追加|新增 Creep|Ajouter un creep|크립 추가|Añadir creep
simCopy|Duplicate|复制配置|Копировать|複製|複製配置|Dupliquer|복제|Duplicar
simRemove|Remove from squad|移出队伍|Убрать из отряда|部隊から外す|移出隊伍|Retirer du groupe|부대에서 제외|Quitar del grupo
simMoveHint|Numbers beside parts show energy per part. Include MOVE and use up to 50 parts.|部件旁的数字是单件能量消耗。至少需要 1 个 MOVE，总计最多 50 个部件。|Рядом указана стоимость одной части. Нужен MOVE, всего до 50 частей.|部位名の横は 1 個のエネルギーコストです。MOVE は必須、合計 50 個まで。|部件旁的數字是單件能量消耗。至少需要 1 個 MOVE，總計最多 50 個部件。|Le coût en énergie est indiqué par pièce. MOVE requis, 50 pièces maximum.|부품 옆 숫자는 개당 에너지 비용입니다. MOVE가 필요하며 총 50개까지입니다.|Las cifras indican la energía por pieza. Incluye MOVE y hasta 50 piezas.
simOverBudget|Exceeds the energy capacity of a fully built RCL 8 room.|孵化能量超出满配 RCL 8 房间的上限。|Превышен предел энергии для создания крипа в комнате RCL 8.|孵化に必要なエネルギーが RCL 8 の最大容量を超えています。|孵化能量超出滿配 RCL 8 房間的上限。|Le coût dépasse la capacité maximale d’une salle RCL 8.|생성 비용이 RCL 8 방의 최대 에너지 용량을 초과합니다.|El coste supera la capacidad máxima de una sala de nivel 8.
simNeedAttack|Include at least one WORK, ATTACK or RANGED_ATTACK in the squad.|队伍至少需要一个 WORK、ATTACK 或 RANGED_ATTACK 部件。|Отряду нужен WORK, ATTACK или RANGED_ATTACK.|部隊には WORK、ATTACK、RANGED_ATTACK のいずれかが必要です。|隊伍至少需要一個 WORK、ATTACK 或 RANGED_ATTACK 部件。|Le groupe doit avoir WORK, ATTACK ou RANGED_ATTACK.|부대에 WORK, ATTACK 또는 RANGED_ATTACK이 필요합니다.|El grupo necesita WORK, ATTACK o RANGED_ATTACK.
simEntry|Entry|进攻入口|Вход|侵入口|進攻入口|Entrée|진입 방향|Entrada
simTile|Entry tile|入口坐标|Клетка входа|侵入座標|入口座標|Case d’entrée|진입 좌표|Casilla de entrada
simN|North|北侧|Север|北|北側|Nord|북쪽|Norte
simE|East|东侧|Восток|東|東側|Est|동쪽|Este
simS|South|南侧|Юг|南|南側|Sud|남쪽|Sur
simW|West|西侧|Запад|西|西側|Ouest|서쪽|Oeste
simEntryHint|Pick a highlighted edge tile. Blank HP keeps existing ramparts, 0 removes them.|可直接点选边缘高亮格。HP 留空保留原值，填 0 移除全部壁垒。|Выберите подсвеченный вход. Пусто — исходные HP, 0 — убрать укрепления.|光る外周マスを選択。HP は空欄で元の値、0 で全防壁を除去。|可點選邊緣高亮格。HP 留空保留原值，填 0 移除全部壁壘。|Cliquez sur une case du bord. PV vides pour garder les remparts, 0 pour les retirer.|강조된 가장자리를 선택하세요. HP를 비우면 원래 값, 0이면 방벽을 제거합니다.|Elige una casilla resaltada. Deja los PV en blanco para conservar las defensas o usa 0 para quitarlas.
simRamparts|All ramparts · HP|全局壁垒 HP|Все укрепления · HP|全防壁の HP|全域壁壘 HP|Remparts · PV|전체 방벽 HP|Murallas · PV
simOriginal|Original HP|沿用原值|Исходные HP|元の HP|沿用原值|PV d’origine|원래 HP|PV originales
simHpRange|Enter a whole number from 0 to 300,000,000.|请输入 0 到 300,000,000 的整数。|Укажите целое число от 0 до 300 000 000.|0～300,000,000 の整数を入力。|請輸入 0 到 300,000,000 的整數。|Entrez un entier de 0 à 300 000 000.|0~300,000,000의 정수를 입력하세요.|Introduce un entero de 0 a 300 000 000.
simNoExit|No passable entrance.|没有可通行的入口。|Нет открытых входов.|通行できる入口がありません。|沒有可通行的入口。|Aucune entrée accessible.|통과 가능한 입구가 없습니다.|No hay entradas disponibles.
simNoTarget|No target buildings found. Choose another room.|没有可攻击的目标建筑，请选择其他房间。|Нет целей. Выберите другую комнату.|対象の建物がありません。別のルームを選択してください。|沒有可攻擊的目標建築，請選擇其他房間。|Aucune cible. Choisissez une autre salle.|목표 건물이 없습니다. 다른 방을 선택하세요.|Sin objetivos. Elige otra sala.
simReady|Ready|准备就绪|Готово|準備完了|準備就緒|Prêt|준비 완료|Listo
simRunning|In progress|模拟中|Идёт бой|進行中|模擬中|En cours|진행 중|En curso
sim_won|Attackers won|进攻方获胜|Атака успешна|攻撃側の勝利|進攻方獲勝|Victoire des assaillants|공격 성공|Victoria atacante
sim_lost|Defenders won|防守方获胜|Атака отбита|防衛側の勝利|防守方獲勝|Victoire de la défense|방어 성공|Victoria defensora
sim_timeout|Time limit reached|达到回合上限|Время вышло|時間切れ|達到回合上限|Temps écoulé|시간 초과|Tiempo agotado
simStart|Start|开始模拟|Начать|開始|開始模擬|Démarrer|시작|Iniciar
simPause|Pause|暂停|Пауза|一時停止|暫停|Pause|일시 정지|Pausa
simContinue|Resume|继续|Продолжить|再開|繼續|Reprendre|계속|Reanudar
simReset|Reset battle|重置对局|Сбросить бой|戦闘をリセット|重設對局|Réinitialiser|전투 초기화|Reiniciar
simSpeed|Speed · ticks per second|模拟倍速 · 每秒回合数|Скорость · тиков/с|速度 · tick/秒|模擬倍速 · 每秒回合數|Vitesse · ticks/s|속도 · 초당 틱|Velocidad · ticks/s
simSurvivors|Attackers left|进攻方存活|В живых|生存数|進攻方存活|Survivants|생존 공격대|Supervivientes
simTargets|Targets left|剩余目标|Осталось целей|残り目標|剩餘目標|Cibles restantes|남은 목표|Objetivos
simDamage|Structure damage|建筑受损 HP|Урон постройкам|建物へのダメージ|建築受損 HP|Dégâts aux bâtiments|건물 피해|Daño estructural
simBreaches|Breaches|破墙数|Пробито стен|突破した壁|破牆數|Brèches|돌파 횟수|Brechas
simEnergy|Tower energy used|防御塔耗能|Энергия башен|タワー消費量|防禦塔耗能|Énergie utilisée par les tours|타워 사용 에너지|Energía de torres usada
simAim|Target|当前目标|Цель|目標|目前目標|Cible|현재 목표|Objetivo
simPending|Waiting|待入场|В очереди|待機|待入場|En attente|대기|En espera
simDestroyed|Destroyed|已摧毁建筑|Разрушено|破壊数|已摧毀建築|Détruits|파괴|Destruidos
simDefense|Defense|防守逻辑|Оборона|防衛|防守邏輯|Défense|방어|Defensa
simScript|Active script|实服脚本|Активный скрипт|稼働中のコード|實服腳本|Script actif|실서버 스크립트|Script activo
simBasic|Basic defense|基础防守|Базовая защита|基本防衛|基礎防守|Défense simple|기본 방어|Defensa básica
simSpawned|Spawns started|已开始孵化|Начато рождений|生成開始数|已開始孵化|Créations lancées|생성 시작|Generaciones iniciadas
simNoBranch|No active World branch with a main module.|未找到包含 main 模块的实服启用分支。|Нет активной ветки World с модулем main.|main のある稼働中のブランチが見つかりません。|找不到包含 main 模組的實服啟用分支。|Aucune branche World active avec un module main.|main 모듈이 있는 활성 브랜치가 없습니다.|No hay rama activa con módulo main.
simTimeout|The local tick timed out. Simulation stopped.|本地回合执行超时，模拟已停止。|Истекло время тика. Симуляция остановлена.|時間切れのため停止しました。|本機回合執行逾時，模擬已停止。|Délai du tick dépassé. Simulation arrêtée.|시간 초과로 시뮬레이션이 중단되었습니다.|El tick local tardó demasiado. Simulación detenida.
simFailed|Could not run the local simulation.|本地模拟执行失败。|Сбой локальной симуляции.|ローカル実行に失敗しました。|本機模擬執行失敗。|Échec de la simulation locale.|로컬 시뮬레이션에 실패했습니다.|Error de simulación local.
simScriptModel|Run your active World branch and a copy of Memory locally for up to 1,500 ticks. Only this room is simulated. No live writes, external rooms, market or remote Memory segments.|在本地用当前启用的实服分支和 Memory 副本防守，最多 1,500 回合。只模拟本房间，不写回实服，不接入邻室、市场或远程 Memory 分段。|Активный код и копия Memory работают локально до 1 500 тиков. Только эта комната, без записи на сервер, соседей, рынка и удалённых сегментов.|稼働中のコードと Memory のコピーで最大 1,500 tick をローカル実行します。対象はこの部屋のみ。サーバーへの書き込み、隣室、市場、リモートセグメントはありません。|在本機用目前啟用的實服分支和 Memory 副本防守，最多 1,500 回合。只模擬本房間，不寫回實服，不連接鄰室、市場或遠端 Memory 分段。|Votre script actif et une copie de Memory s’exécutent localement pendant 1 500 ticks au plus. Une seule salle, sans écriture serveur, marché, salles voisines ni segments distants.|활성 스크립트와 Memory 사본으로 최대 1,500틱 동안 이 방만 로컬 실행합니다. 서버 쓰기, 이웃 방, 시장, 원격 세그먼트는 제외됩니다.|Ejecuta tu rama activa y una copia de Memory localmente hasta 1500 ticks. Solo esta sala, sin escrituras, salas vecinas, mercado ni segmentos remotos.
simModel|Basic defense uses towers and existing guards. Destroy all towers and spawns within 1,500 ticks, or other core structures if neither exists.|基础防守使用防御塔和现有守卫。在 1,500 回合内摧毁所有防御塔和孵化器。若二者均无，则以其他核心建筑为目标。|Базовая защита использует башни и стражей. За 1 500 тиков уничтожьте башни и спавны, а при их отсутствии — другие ключевые здания.|基本防衛はタワーと既存の守備兵を使います。1,500 tick 以内に全タワーとスポーン、両方なければ他の主要施設を破壊します。|基礎防守使用防禦塔和現有守衛。在 1,500 回合內摧毀所有防禦塔和孵化器。若二者皆無，則以其他核心建築為目標。|Défense simple avec tours et gardes présents. Détruisez les tours et les spawns en 1 500 ticks. À défaut, visez les autres bâtiments clés.|기본 방어는 타워와 기존 병력을 사용합니다. 1,500틱 안에 모든 타워와 스폰을 파괴하세요. 둘 다 없으면 다른 핵심 건물이 목표입니다.|Defensa básica con torres y guardias existentes. Destruye las torres y los spawns en 1500 ticks. Si no hay, ataca otros edificios clave.
findRoom|Find a room|搜索房间|Найти комнату|ルームを検索|搜尋房間|Chercher une salle|방 검색|Buscar sala
recenter|Center on first room|定位首个房间|К первой комнате|最初のルームへ|定位首個房間|Centrer sur la première salle|첫 번째 방으로|Centrar en la primera sala
zoomIn|Zoom in|放大|Приблизить|拡大|放大|Agrandir|확대|Acercar
zoomOut|Zoom out|缩小|Отдалить|縮小|縮小|Réduire|축소|Alejar
mapHint|Drag to pan · Scroll to zoom|拖动平移 · 滚轮缩放|Перетаскивание · Масштаб колесом|ドラッグで移動 · スクロールで拡大縮小|拖動平移 · 滾輪縮放|Glisser pour déplacer · Molette pour zoomer|드래그로 이동 · 휠로 확대|Arrastra para mover · Rueda para ampliar
tileFailed|Some map tiles are unavailable|部分地图区块未加载|Часть карты недоступна|一部のマップが読み込めません|部分地圖區塊未載入|Certaines tuiles sont indisponibles|일부 지도 타일 사용 불가|Parte del mapa no está disponible
roomOwner|Owner|所属玩家|Владелец|所有者|所屬玩家|Propriétaire|소유자|Propietario
roomStore|Storage|库存|Хранилище|貯蔵|庫存|Stock|저장량|Almacén
docsUnavailable|Could not refresh the API reference.|官方 API 文档更新失败。|Не удалось обновить справочник.|API 資料の更新に失敗しました。|無法更新 API 文件。|Échec de la mise à jour du guide API.|API 문서를 갱신할 수 없습니다.|No se pudo actualizar la documentación.`.split('\n').map(row=>{
  const [key,...values]=row.split('|')
  return [key,values]
}))
let index=0
export function setLocale(lang){
  index=Math.max(0,Object.keys(languages).indexOf(lang))
  document.documentElement.lang=Object.keys(languages)[index]
}
export const t=key=>messages[key]?.[index]||key
