param([string]$Directory,[switch]$Desktop)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot '../page-studio/integration/interactive-process.ps1')
$config=Get-Content -LiteralPath (Join-Path $Directory 'config.json') -Raw -Encoding UTF8|ConvertFrom-Json
$targetDesktop=if($config.url){'BossCapture'}else{'Default'}
if (!$Desktop -and [InteractiveProcess]::DesktopName() -ne $targetDesktop) {
    $cmd="& '$($PSCommandPath.Replace("'","''"))' -Desktop -Directory '$($Directory.Replace("'","''"))'"
    $encoded=[Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd))
    [void][InteractiveProcess]::Start((Get-Command powershell.exe).Source,"-NoProfile -ExecutionPolicy Bypass -EncodedCommand $encoded",('WinSta0\'+$targetDesktop),0)
    return
}
function Write-Event($data) {
    [IO.File]::AppendAllText((Join-Path $Directory 'events'), (($data|ConvertTo-Json -Compress -Depth 5)+[Environment]::NewLine),[Text.UTF8Encoding]::new($false))
}
function Check-Stop {
    if (Test-Path -LiteralPath (Join-Path $Directory 'stop')) { throw '已停止采集' }
    if ($browserWindow -and ![Native.BossForeground]::IsWindow($browserWindow)) {
        throw [OperationCanceledException]::new('授权浏览器已关闭，采集已取消，已保存的结果仍可查看')
    }
}
function Read-Page {
    Check-Stop
    $doc=$null
    $attempts=if($script:lockedUrl){8}else{40}
    for($retry=0;$retry -lt $attempts;$retry++){
        Check-Stop
        if($browserWindow){
            try {
                $root=[System.Windows.Automation.AutomationElement]::FromHandle($browserWindow)
                $candidate=$root.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$docCondition)
                if($candidate){
                    $url=[string]$candidate.GetCurrentPropertyValue($valueProp)
                    if($url -match '^https://www\.zhipin\.com/(?:web/user|web/common/security|security-check|web/geek/login)'){
                        throw 'BOSS 要求登录或验证，请通过授权登录完成后关闭专用窗口，再开始后台采集'
                    }
                    if($url -match '^https://www\.zhipin\.com/web/geek/jobs(?:\?|$)'){
                        $doc=$candidate
                        break
                    }
                }
            } catch [System.Windows.Automation.ElementNotAvailableException] {}
        }
        Start-Sleep -Milliseconds 600
    }
    if (!$doc) { throw '授权窗口中未找到职位搜索页，请检查当前标签页' }
    if ($cfg.url -and !$script:lockedUrl) {
        Add-Type -AssemblyName System.Web
        $actual=[Web.HttpUtility]::ParseQueryString(([uri]$url).Query)
        $expected=[Web.HttpUtility]::ParseQueryString(([uri]$cfg.url).Query)
        foreach($key in $expected.AllKeys){
            if ($expected[$key] -and $expected[$key] -ne $actual[$key]) {throw "搜索条件不一致，请检查 $key 后重试"}
        }
    }
    if ($script:lockedUrl -and $url -ne $script:lockedUrl) { throw '搜索页面已切换，采集暂停' }
    $rows=@(Read-Rows $doc)
    if($rows.name -contains '安全验证'){throw '请手动完成安全验证后重试'}
    $links=@($rows|Where-Object {$_.href -match '^https://www\.zhipin\.com/job_detail/[\w~-]+\.html$' -and $_.name -ne '查看更多信息' -and ($rows[$_.index-1].kind -eq 'ListItem' -or ($rows[$_.index-1].kind -eq 'Image' -and $rows[$_.index-2].kind -eq 'ListItem'))})
    if($links.Count){$script:lockedUrl=$url}
    [pscustomobject]@{rows=$rows;links=$links}
}
function Read-Rows($doc) {
    $cache=[System.Windows.Automation.CacheRequest]::new()
    $cache.Add([System.Windows.Automation.AutomationElement]::ControlTypeProperty)
    $cache.Add([System.Windows.Automation.AutomationElement]::NameProperty)
    $cache.Add($valueProp)
    $cache.Push()
    try { $nodes=$doc.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition) } finally { $cache.Pop() }
    $rows=for($i=0;$i -lt $nodes.Count;$i++){
        $el=$nodes[$i]
        $type=([string]$el.Cached.ControlType.ProgrammaticName) -replace '^ControlType\.', ''
        $name=$el.Cached.Name
        $href=''
        if($type -in @('Hyperlink','Image')){ $href=([string]$el.GetCachedPropertyValue($valueProp) -split '\?')[0] }
        [pscustomobject]@{node=$el;kind=$type;name=$name;href=$href;index=$i}
    }
    $rows
}
function Scroll-JobList($page) {
    if(!$page.links.Count){return}
    $last=$page.links[-1].node
    $itemScroll=$null
    if($last.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern,[ref]$itemScroll)){
        $itemScroll.ScrollIntoView()
    }
    $walker=[System.Windows.Automation.TreeWalker]::ControlViewWalker
    for($element=$walker.GetParent($last);$element;$element=$walker.GetParent($element)){
        $scroll=$null
        if($element.TryGetCurrentPattern([System.Windows.Automation.ScrollPattern]::Pattern,[ref]$scroll) -and $scroll.Current.VerticallyScrollable){
            $scroll.SetScrollPercent([System.Windows.Automation.ScrollPattern]::NoScroll,100)
            break
        }
        if($element.Current.ControlType -eq [System.Windows.Automation.ControlType]::Document){break}
    }
}
function Get-JobDescriptionRows($rows) {
    $recruiterRole='^(?:.{1,80}\s*[·・]\s*)?(?:HR(?:BP|经理|专员|主管|总监)?|招聘者|招聘专员|招聘经理|人事专员|人事经理|人力资源经理)$'
    for($i=0;$i -lt $rows.Count;$i++){
        $row=$rows[$i]
        $name=([string]$row.name).Trim()
        if($row.kind -eq 'Image' -or $name -match '^(职位发布者|招聘者信息|招聘方信息|招聘人信息|竞争力分析|公司基本信息|工商信息|工作地址|公司信息|查看更多信息|BOSS\s*安全提示)$'){
            break
        }
        if($name -match '^.{1,30}\s+(?:在线|刚刚活跃|今日活跃|本周活跃|近期活跃|\d+分钟前活跃)$' -or $name -match $recruiterRole -or $name -match '^(在线|刚刚活跃|今日活跃|本周活跃|近期活跃|\d+分钟前活跃)$'){break}
        if($name -match '^[\p{L}·]{1,12}(?:先生|女士)$'){
            $end=[Math]::Min($rows.Count-1,$i+5)
            if($end -gt $i -and @($rows[($i+1)..$end]|Where-Object {$_.name -match $recruiterRole -or $_.name -match '^(在线|.*活跃)$'}).Count){break}
        }
        $row
    }
}
function Read-Detail($link,$page) {
    $rows=$page.rows
    $end=$rows|Where-Object {$_.name -eq '查看更多信息' -and $_.href -ceq $link.href}|Select-Object -First 1
    if(!$end){return}
    $desc=$rows|Where-Object {$_.name -eq '职位描述' -and $_.index -lt $end.index}|Select-Object -Last 1
    if(!$desc){
        $desc=$rows|Where-Object {$_.name -eq '工作地址' -and $_.index -lt $end.index}|Select-Object -Last 1
        if(!$desc){return}
    }
    $header=$rows[([math]::Max(0,$desc.index-20))..($desc.index-1)]
    $title=$header|Where-Object {$_.kind -eq 'Text' -and $_.name -eq $link.name}|Select-Object -Last 1
    if(!$title){return}
    $details=$rows[($desc.index+1)..($end.index-1)]
    $expand=$null
    $description=@(Get-JobDescriptionRows $details)
    foreach($item in $description){
        if($item.name -in @('工作地址','公司信息')){break}
        if($item.kind -in @('Button','Hyperlink') -and !$item.href -and $item.name -in @('展开','展开全部','展开全文','展开职位描述')){
            $expand=$item.node
            break
        }
    }
    $body=foreach($item in $description) {
        if ($item.name -in @('工作地址','公司信息','查看更多信息')) {break}
        if ($item.kind -eq 'Text' -and $item.name -notmatch '^\s*$') { $item.name }
        elseif ($item.kind -notin @('List','ListItem','Text')) {break}
    }
    $jd=($body -join [Environment]::NewLine).Trim()
    if($desc.name -ne '职位描述'){$jd=''}
    $loc=$header|Where-Object {$_.kind -eq 'Hyperlink' -and $_.index -gt $title.index -and $_.href -match '/c\d+'}|Select-Object -First 1
    $meta=@($header|Where-Object {$_.kind -eq 'ListItem' -and $_.index -gt $title.index})
    $address=$details|Where-Object {$_.name -eq '工作地址'}|Select-Object -First 1
    $card=$page.links|Where-Object {$_.href -ceq $link.href}|Select-Object -First 1
    if(!$card){return}
    $company=''
    for($j=$card.index+1;$j -lt $title.index;$j++){
        if($page.links.index -contains $j){break}
        if($rows[$j].href -match '/(?:gongsi|company)/' -and $rows[$j].name){ $company=$rows[$j].name;break }
    }
    if(!$company){
        $company=($rows[$title.index..($end.index-1)]|Where-Object {$_.href -match '/(?:gongsi|company)/' -and $_.name}|Select-Object -First 1).name
    }
    $salary=[string](($header|Where-Object {$_.index -gt $title.index -and $_.name -match '^\s*(?:面议|\d+(?:\.\d+)?\s*(?:[-–~至]\s*\d+(?:\.\d+)?)?\s*(?:[Kk万]|元[/／][天时月])(?:\s*[·•]\s*\d+薪)?)\s*$'}|Select-Object -First 1).name)
    $city=if($loc){$loc.name}else{$meta[0].name}
    if($desc.name -eq '工作地址'){$address=$desc}
    $place=if($address){$rows[$address.index+1].name}else{''}
    @{url=$card.href;title=$card.name;company=$company;city=$city;salary=$salary;experience=$meta[1].name;degree=$meta[2].name;tags=@($description|Where-Object kind -eq 'ListItem'|ForEach-Object {$_.name});address=$place;jdText=$jd;expand=$expand}
}
function Get-BrowserTab {
    for($attempt=0;$attempt -lt 12;$attempt++){
        try {
            $tabState=Get-SelectedBrowserTab
            if($tabState){return $tabState}
        } catch [System.Windows.Automation.ElementNotAvailableException] {}
        Start-Sleep -Milliseconds 250
    }
    throw '浏览器切换后未检测到选中标签页'
}
function Get-SelectedBrowserTab {
    if(![Native.BossForeground]::IsWindow($browserWindow)){
        throw [OperationCanceledException]::new('授权浏览器已关闭')
    }
    $root=[System.Windows.Automation.AutomationElement]::FromHandle($browserWindow)
    $walker=[System.Windows.Automation.TreeWalker]::ControlViewWalker
    $tabs=@(foreach($tabItem in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants,$tabCondition)){
        $parent=$walker.GetParent($tabItem)
        $inPage=$false
        while($parent){
            if($parent.Current.ControlType -eq [System.Windows.Automation.ControlType]::Document){$inPage=$true;break}
            if([System.Windows.Automation.Automation]::Compare($parent,$root)){break}
            $parent=$walker.GetParent($parent)
        }
        if(!$inPage){$tabItem}
    })
    foreach($tab in $tabs){
        $selection=$null
        if($tab.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern,[ref]$selection) -and $selection.Current.IsSelected){
            $doc=$root.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$docCondition)
            $fullUrl=if($doc){[string]$doc.GetCurrentPropertyValue($valueProp)}
            $url=($fullUrl -split '[?#]')[0]
            return @{tab=$tab;tabId=($tab.GetRuntimeId() -join '.');title=$tab.Current.Name;doc=$doc;url=$url;fullUrl=$fullUrl;tabs=$tabs}
        }
    }
}
function Invoke-Control($row) {
    $pattern=$null
    if($row -and $row.node.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$pattern)){
        $pattern.Invoke()
        return $true
    }
    return $false
}
function Test-DetailUrl($actual,$expected) {
    if($actual -ceq $expected){return $true}
    if($expected -cmatch '^https://www\.zhipin\.com/gongsi/([\w~-]+)\.html$'){
        return $actual -ceq "https://www.zhipin.com/gongsi/job/$($Matches[1]).html"
    }
    return $false
}
function Read-NewTab($link,$read) {
    Check-Stop
    $original=Get-BrowserTab
    $existingIds=@($original.tabs|ForEach-Object {$_.GetRuntimeId() -join '.'})
    if(!(Invoke-Control $link)){throw '无法打开详情链接'}
    $opened=$null
    try{
        for($retry=0;$retry -lt 32;$retry++){
            Check-Stop
            if($retry -gt 0){Start-Sleep -Milliseconds 500}
            $current=Get-BrowserTab
            if($existingIds -contains $current.tabId){continue}
            if(!$current.doc){continue}
            $url=([string]$current.doc.GetCurrentPropertyValue($valueProp) -split '[?#]')[0]
            if(!(Test-DetailUrl $url $link.href)){continue}
            $opened=$current.tab
            $openedId=$current.tabId
            Check-Stop
            $result=& $read @(Read-Rows $current.doc)
            if($result){return $result}
        }
        return $null
    }finally{
        if($opened){
            for($settle=0;$settle -lt 12;$settle++){
                $current=Get-BrowserTab
                $correctTab=$current.tabId -ceq $openedId -and (Test-DetailUrl $current.url $link.href)
                if($correctTab){break}
                if($current.tabId -ceq $original.tabId){
                    $owned=$current.tabs|Where-Object {($_.GetRuntimeId() -join '.') -ceq $openedId}|Select-Object -First 1
                    if(!$owned){break}
                    try {
                        $selection=$owned.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
                        $selection.Select()
                    } catch [System.Windows.Automation.ElementNotAvailableException] {}
                }
                Start-Sleep -Milliseconds 250
            }
            if($correctTab){
                $opened=$current.tab
                $closeCondition=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Button)
                $buttons=$opened.FindAll([System.Windows.Automation.TreeScope]::Descendants,$closeCondition)
                $closed=$false
                foreach($button in $buttons){
                    if($button.Current.Name -match '^(关闭(?:标签页)?|Close(?: tab)?)(?:$|[：:（(])' -and (Invoke-Control @{node=$button})){
                        $closed=$true
                        break
                    }
                }
                if($closed){
                    for($wait=0;$wait -lt 12;$wait++){
                        Start-Sleep -Milliseconds 200
                        $remainingIds=@((Get-BrowserTab).tabs|ForEach-Object {$_.GetRuntimeId() -join '.'})
                        if($remainingIds -notcontains $openedId){break}
                    }
                }
            }
            # Nested company navigation may leave another tab selected. Never close an unknown tab.
            Restore-Opener $original
            $remainingIds=@((Get-BrowserTab).tabs|ForEach-Object {$_.GetRuntimeId() -join '.'})
            if($remainingIds -contains $openedId){$script:retainedTabs++}
        }else{
            Restore-Opener $original
        }
    }
}
function Restore-Opener($original) {
    for($attempt=0;$attempt -lt 12;$attempt++){
        $current=Get-BrowserTab
        if($current.fullUrl -and $current.fullUrl -ceq $original.fullUrl){return}
        if($original.url -cmatch '^https://www\.zhipin\.com/(job_detail|gongsi)/' -and
            (Test-DetailUrl $current.url $original.url)){return}
        $opener=$current.tabs|Where-Object {
            ($_.GetRuntimeId() -join '.') -ceq $original.tabId
        }|Select-Object -First 1
        if(!$opener -and $original.title){
            $matching=@($current.tabs|Where-Object {$_.Current.Name -ceq $original.title})
            if($matching.Count -eq 1){$opener=$matching[0]}
        }
        if($opener){
            try {
                $selection=$opener.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
                $selection.Select()
            } catch [System.Windows.Automation.ElementNotAvailableException] {}
        }
        Start-Sleep -Milliseconds 350
    }
    throw '关闭详情后无法恢复原标签页，采集已暂停'
}
function Get-CompanySection($rows,$label) {
    $heading=$rows|Where-Object name -eq $label|Select-Object -Last 1
    if(!$heading){return}
    foreach($row in ($rows|Where-Object {$_.index -gt $heading.index})){
        if($row.name -match '^(公司简介|公司相册|产品介绍|人才发展|工作时间及福利|工商信息|公司地址|高管介绍|热招职位|招聘职位(?:[（(]\d+[）)])?|.{1,60}招聘Boss|相似公司|推荐公司|友情链接)$'){break}
        $row
    }
}
function Read-RecruitmentSummary($rows,$total) {
    $section=$rows|Where-Object {$_.name -match '^\s*职位类型\s*[：:]?\s*$'}|Select-Object -First 1
    $recruitmentTab=Get-BrowserTab
    for($attempt=0;!$section -and $attempt -lt 8;$attempt++){
        Check-Stop
        Start-Sleep -Milliseconds 350
        $active=Get-BrowserTab
        if($active.tabId -cne $recruitmentTab.tabId -or !(Test-DetailUrl $active.url $recruitmentTab.url)){return}
        $rows=@(Read-Rows $active.doc)
        $section=$rows|Where-Object {$_.name -match '^\s*职位类型\s*[：:]?\s*$'}|Select-Object -First 1
    }
    if(!$section){return}
    $categories=[ordered]@{}
    $labels=@(foreach($row in ($rows|Where-Object {$_.index -gt $section.index})){
        if($row.name -match '^\s*(工作城市|工作经验|学历要求|薪资待遇|查找职位中包含的关键词)' -or $row.href -match '/job_detail/'){break}
        if($row.name -and $row.kind -in @('Text','Button','Hyperlink','TabItem','ListItem','RadioButton','CheckBox')){$row.name.Trim()}
    })
    foreach($match in [regex]::Matches(($labels -join ' '),'([^()（）]+?)\s*[（(]\s*([\d,]+)\s*[）)]')){
        $label=$match.Groups[1].Value.Trim()
        $count=0
        if(!$label -or ![int]::TryParse($match.Groups[2].Value.Replace(',',''),[ref]$count)){continue}
        if($label -eq '全部'){$total=$count;continue}
        $categories[$label]=$count
    }
    if(!$categories.Count){return}
    @{
        total=$total
        categories=@(foreach($key in $categories.Keys){@{name=$key;count=$categories[$key]}})
    }
}
function Read-CompanyPage($rows) {
    $companyTab=Get-BrowserTab
    $heading=$rows|Where-Object name -eq '工商信息'|Select-Object -First 1
    $addressHeading=$rows|Where-Object name -eq '公司地址'|Select-Object -First 1
    for($attempt=0;!$heading -and $attempt -lt 6;$attempt++){
        Check-Stop
        Start-Sleep -Milliseconds 500
        $active=Get-BrowserTab
        if($active.tabId -cne $companyTab.tabId -or !(Test-DetailUrl $active.url $companyTab.url)){return}
        $rows=@(Read-Rows $active.doc)
        $heading=$rows|Where-Object name -eq '工商信息'|Select-Object -First 1
    }
    $addressHeading=$rows|Where-Object name -eq '公司地址'|Select-Object -First 1
    if(!$heading -and !$addressHeading -and $rows.name -notcontains '公司简介'){return}
    $registration=[ordered]@{}
    if($heading){
        $end=if($addressHeading -and $addressHeading.index -gt $heading.index){$addressHeading.index}else{[Math]::Min($rows.Count,$heading.index+45)}
        $region=@($rows|Where-Object {$_.index -gt $heading.index -and $_.index -lt $end})
        $more=$region|Where-Object {$_.name -in @('查看更多信息','查看全部','展开','展开全部') -and $_.kind -in @('Button','Hyperlink','Text') -and !$_.href}|Select-Object -First 1
        if(!$script:expandedCompanyRegistration -and (Invoke-Control $more)){
            $script:expandedCompanyRegistration=$true
            for($attempt=0;$attempt -lt 5;$attempt++){
                Check-Stop
                Start-Sleep -Milliseconds 350
                $active=Get-BrowserTab
                if($active.tabId -cne $companyTab.tabId -or !(Test-DetailUrl $active.url $companyTab.url)){return}
                $rows=@(Read-Rows $active.doc)
                if($rows.name -match '^\s*(统一社会信用代码|经营范围|注册地址)'){break}
            }
            $heading=$rows|Where-Object name -eq '工商信息'|Select-Object -First 1
            $addressHeading=$rows|Where-Object name -eq '公司地址'|Select-Object -First 1
        }
        for($j=$heading.index+1;$j -lt $rows.Count-1;$j++){
            if($rows[$j].name -eq '公司地址'){break}
            if($j -gt $heading.index+100){break}
            $parts=(([string]$rows[$j].name).Trim() -split '[：:]',2)
            $label=$parts[0].Trim()
            $inlineValue=if($parts.Count -gt 1){$parts[1].Trim()}
            if($label -match '^(公司名称|企业名称|法定代表人|成立日期|成立时间|企业类型|经营状态|注册资本|统一社会信用代码|注册地址|登记机关|经营范围|营业期限)$'){
                $value=$inlineValue
                if(!$value){
                    for($k=$j+1;$k -lt [Math]::Min($j+5,$rows.Count);$k++){
                        $next=([string]$rows[$k].name).Trim()
                        if($next -match '^(公司名称|企业名称|法定代表人|成立日期|成立时间|企业类型|经营状态|注册资本|统一社会信用代码|注册地址|登记机关|经营范围|营业期限)([：:]|$)'){break}
                        if($next -and $rows[$k].kind -in @('Text','ListItem','Hyperlink')){$value=$next;break}
                    }
                }
                if($value){$registration[$label]=$value}
            }
        }
    }
    $addresses=@()
    if($registration['注册地址']){$addresses+= $registration['注册地址']}
    if($addressHeading){
        $moreAddresses=$rows|Where-Object {$_.index -gt $addressHeading.index -and $_.index -le ($addressHeading.index+35) -and !$_.href -and $_.name -match '^(查看|展开)(全部|更多)(公司)?地址$'}|Select-Object -First 1
        if(Invoke-Control $moreAddresses){
            Start-Sleep -Milliseconds 500
            $rows=@(Read-Rows (Get-BrowserTab).doc)
            $addressHeading=$rows|Where-Object name -eq '公司地址'|Select-Object -First 1
        }
        $addresses+= @(foreach($row in ($rows|Where-Object {$_.index -gt $addressHeading.index}|Select-Object -First 80)){
            if($row.name -match '^(推荐公司|热门职位|公司相册|招聘职位|附近公司)'){break}
            if($row.kind -in @('Text','ListItem','Hyperlink') -and $row.name -match '^.{4,100}(?:区|县|市|路|街|号|栋|园区).{0,100}$'){$row.name}
        })
    }
    $intro=@(Get-CompanySection $rows '公司简介')
    $expand=$intro|Where-Object {$_.name -in @('展开','展开全文','展开全部') -and !$_.href}|Select-Object -First 1
    if(Invoke-Control $expand){
        Start-Sleep -Milliseconds 350
        $rows=@(Read-Rows (Get-BrowserTab).doc)
        $intro=@(Get-CompanySection $rows '公司简介')
    }
    $album=@(Get-CompanySection $rows '公司相册')
    $albumHeading=$rows|Where-Object name -eq '公司相册'|Select-Object -First 1
    $albumScroll=$null
    if($albumHeading -and $albumHeading.node.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern,[ref]$albumScroll)){
        $albumScroll.ScrollIntoView()
        Start-Sleep -Milliseconds 450
        $album=@(Get-CompanySection @(Read-Rows (Get-BrowserTab).doc) '公司相册')
    }
    $photoRows=@($album|Where-Object kind -eq 'Image')
    $photoLinks=@($album|Where-Object {$_.href -match '^https://[^/]+/[^?#]+\.(?:jpe?g|png|webp|avif)$'}|ForEach-Object href|Select-Object -Unique)
    $products=@(Get-CompanySection $rows '产品介绍'|Where-Object {$_.kind -in @('Text','Link','Hyperlink') -and $_.name}|ForEach-Object name|Select-Object -Unique)
    $welfare=@(Get-CompanySection $rows '工作时间及福利'|Where-Object {$_.kind -in @('Text','ListItem','Button') -and $_.name.Trim() -and $_.name -notmatch '招聘|查看'}|ForEach-Object {$_.name.Trim()}|Select-Object -Unique)
    $hours=@($welfare|Where-Object {$_ -match '\d{1,2}[:：]\d{2}|加班|双休|单休|轮休|休息|工作制'})
    $total=0
    $jobsTab=$rows|Where-Object {$_.kind -in @('Button','Hyperlink','TabItem','Text') -and $_.name -match '^招聘职位\s*[（(]\d+[）)]$'}|Select-Object -First 1
    if($jobsTab.name -match '\d+'){$total=[int]$Matches[0]}
    $allJobs=$rows|Where-Object {$_.name -match '^查看全部\s*\d*\s*个?职位$' -and $_.kind -in @('Button','Hyperlink')}|Select-Object -First 1
    if(!$total -and $allJobs.name -match '\d+'){$total=[int]$Matches[0]}
    if($allJobs.href -cmatch '^https://www\.zhipin\.com/gongsi/job/[\w~-]+\.html$'){$jobsTab=$allJobs}
    $summary=$null
    if($jobsTab.href -cmatch '^https://www\.zhipin\.com/gongsi/(?:job/)?[\w~-]+\.html$' -and $jobsTab.href -cne (Get-BrowserTab).url){
        $summary=Read-NewTab $jobsTab {param($jobRows) Read-RecruitmentSummary $jobRows $total}
    }elseif($jobsTab -and (Invoke-Control $jobsTab)){
        Start-Sleep -Milliseconds 800
        $selected=Get-BrowserTab
        if($selected.tabId -ceq $companyTab.tabId -and (Test-DetailUrl $selected.url $companyTab.url)){
            $summary=Read-RecruitmentSummary @(Read-Rows $selected.doc) $total
        }
    }
    if(!$summary -and $total){$summary=@{total=$total;categories=@()}}
    $talent=@(Get-CompanySection $rows '人才发展'|Where-Object {$_.kind -in @('Text','Button','ListItem') -and $_.name.Trim()}|ForEach-Object {$_.name.Trim()}|Select-Object -Unique)
    @{
        registration=$registration
        companyAddresses=@($addresses|Select-Object -Unique)
        companyProfile=@{
            introduction=(@($intro|Where-Object {$_.kind -eq 'Text' -and $_.name -notin @('展开','收起','展开全文','展开全部')}|ForEach-Object name) -join [Environment]::NewLine).Trim()
            photoCount=$photoRows.Count
            photoLabels=@($photoRows|Where-Object name|ForEach-Object name|Select-Object -Unique)
            photoLinks=$photoLinks
            talentDevelopment=$talent
            products=$products
            workingHours=$hours
            benefits=@($welfare|Where-Object {$_ -notin $hours})
            recruitment=$summary
        }
    }
}
function Read-DeepJob($job,$page) {
    $more=$page.rows|Where-Object {$_.name -match '^\s*(查看更多信息|查看职位详情|查看完整职位)\s*$' -and $_.href -ceq $job.url}|Select-Object -First 1
    $job.deepStatus='详情页未读到，已保留列表详情'
    if(!$more){$job.deepStatus='搜索页没有可核验的职位详情入口，已保留列表摘要';return $job}
    $deep=Read-NewTab $more {
        param($rows)
        $desc=$rows|Where-Object {$_.name -match '^\s*(职位描述|岗位描述|职位详情)\s*$'}|Select-Object -First 1
        if(!$desc){return}
        $title=$rows|Where-Object {$_.index -lt $desc.index -and ([string]$_.name -replace '\s','') -ceq ($job.title -replace '\s','')}|Select-Object -Last 1
        $header=@(if($title){$rows|Where-Object {$_.index -gt $title.index -and $_.index -lt $desc.index}})
        $expand=foreach($row in (Get-JobDescriptionRows @($rows|Where-Object {$_.index -gt $desc.index}))){
            if($row.kind -eq 'Image' -or $row.name -match '^(竞争力分析|公司基本信息|工商信息|工作地址|BOSS\s*安全提示)$'){break}
            if(!$row.href -and $row.name -in @('展开','展开全部','展开全文','展开职位描述')){$row;break}
        }
        if(Invoke-Control $expand){
            Start-Sleep -Milliseconds 500
            $rows=@(Read-Rows (Get-BrowserTab).doc)
            $desc=$rows|Where-Object {$_.name -match '^\s*(职位描述|岗位描述|职位详情)\s*$'}|Select-Object -First 1
            if(!$desc){return}
        }
        $tags=@()
        $body=@(foreach($row in (Get-JobDescriptionRows @($rows|Where-Object {$_.index -gt $desc.index}))){
            if($row.name -match '^(竞争力分析|公司基本信息|工商信息|工作地址|BOSS\s*安全提示|职位发布者)$' -or $row.kind -eq 'Image'){break}
            if($row.kind -eq 'ListItem' -and $row.name){$tags+= $row.name}
            if($row.kind -eq 'Text' -and $row.name -and $row.name -notin @('微信扫码分享','举报','展开','展开全部','展开全文','收起')){$row.name}
        })
        if(!$body.Count){return}
        $salary=($header|Where-Object name -match '^(面议|\d+(?:\.\d+)?\s*(?:[-–~至]\s*\d+(?:\.\d+)?)?\s*(?:[Kk万]|元[/／][天时月])(?:\s*·\s*\d+薪)?)$'|Select-Object -First 1).name
        $experience=($header|Where-Object name -match '^(经验不限|在校/应届|应届生|\d+.*(?:年|天/周).*)$'|Select-Object -First 1).name
        $degree=($header|Where-Object name -match '^(学历不限|初中及以下|高中|中专/中技|大专|本科|硕士|博士)$'|Select-Object -First 1).name
        $work=$rows|Where-Object name -eq '工作地址'|Select-Object -First 1
        $companyHead=$rows|Where-Object name -eq '公司基本信息'|Select-Object -First 1
        $company=@(if($companyHead){foreach($row in ($rows|Where-Object {$_.index -gt $companyHead.index}|Select-Object -First 18)){
            if($row.name -in @('查看全部职位','查看所有职位','下载APP')){break}
            if($row.name -and $row.kind -in @('Text','ListItem')){$row.name}
        }})
        $companyLink=$rows|Where-Object {$_.href -cmatch '^https://www\.zhipin\.com/gongsi/[\w~-]+\.html$' -and ($_.name -ceq $job.company -or ($companyHead -and $_.index -gt $companyHead.index -and $_.index -lt ($companyHead.index+18)))}|Select-Object -First 1
        $registration=@{}
        $addresses=@()
        $business=$null
        if($companyLink){
            $job.companyUrl=$companyLink.href
            $business=$companyCache[$companyLink.href]
            if(!$business){
                $script:expandedCompanyRegistration=$false
                $business=Read-NewTab $companyLink {param($companyRows) Read-CompanyPage $companyRows}
                if($business -and $business.registration.Count -and $business.companyAddresses.Count){
                    $companyCache[$companyLink.href]=$business
                }
            }
            if($business){$registration=$business.registration;$addresses=$business.companyAddresses;$job.companyProfile=$business.companyProfile}
        }
        $job.tags=@($job.tags+$tags|Where-Object {$_}|Select-Object -Unique)
        $job.detailSource='detail'
        $job.jdText=($body -join [Environment]::NewLine)
        if($salary){$job.salary=$salary}
        if($experience){$job.experience=$experience}
        if($degree){$job.degree=$degree}
        if($work -and $rows[$work.index+1].name){$job.address=$rows[$work.index+1].name}
        $job.benefits=@($header|Where-Object name -match '^(带薪年假|股票期权|保底工资|绩效奖金|五险一金|补充医疗保险|年终奖|餐补|交通补助|节日福利|定期体检|加班补助|全勤奖|住房补贴|员工旅游|免费班车|包吃|包住|团建聚餐|零食下午茶|生日福利|通讯补贴)$'|ForEach-Object name|Select-Object -Unique)
        if($job.companyProfile.benefits){
            $job.benefits=@(($job.benefits+$job.companyProfile.benefits)|ForEach-Object {$_.Trim()}|Where-Object {$_}|Select-Object -Unique)
        }
        $job.companyInfo=@($company|Select-Object -Unique)
        $job.registration=$registration
        $job.companyAddresses=$addresses
        $job.deepStatus=if($registration.Count -and $addresses.Count){'已读取职位详情、工商信息和公司地址'}
            elseif($companyLink){'已读取职位详情，公司工商信息或地址未完整读取'}
            else{'已读取职位详情，未找到公司详情入口'}
        return $job
    }
    if($deep){return $deep}
    return $job
}
try {
    Add-Type -AssemblyName UIAutomationClient
    $cfg=Get-Content -LiteralPath (Join-Path $Directory 'config.json') -Raw -Encoding UTF8|ConvertFrom-Json
    Add-Type -Name BossForeground -Namespace Native -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool IsWindow(System.IntPtr window);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool IsIconic(System.IntPtr window);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool PostMessage(System.IntPtr hwnd, uint msg, System.IntPtr w, System.IntPtr l);
'@
    $pattern='--user-data-dir="?'+[regex]::Escape($cfg.profile)+'(?:"|\s|$)'
    $owner=Get-CimInstance Win32_Process -Filter "name='chrome.exe' OR name='msedge.exe'"|Where-Object {$_.CommandLine -match $pattern -and $_.CommandLine -notmatch '--type='}|Select-Object -First 1
    if(!$owner){throw '授权窗口未打开'}
    $browserId=$owner.ProcessId
    $browserWindow=$null
    for($retry=0;$retry -lt 20 -and !$browserWindow;$retry++){
        $handle=(Get-Process -Id $browserId -ErrorAction SilentlyContinue).MainWindowHandle
        if($handle -and $handle -ne [IntPtr]::Zero){$browserWindow=$handle}
        if(!$browserWindow){Start-Sleep -Milliseconds 250}
    }
    if(!$browserWindow){throw '未找到授权浏览器窗口'}

    $docCondition=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Document)
    $tabCondition=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::TabItem)
    $valueProp=[System.Windows.Automation.ValuePattern]::ValueProperty
    $seen=[Collections.Generic.HashSet[string]]::new()
    $existingIds=[Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    foreach($id in $cfg.existingIds){[void]$existingIds.Add([string]$id)}
    $duplicates=0
    $companyCache=@{}
    $count=0
    $script:retainedTabs=0
    $reason='已达到采集上限'
    for($batch=1;$count -lt $cfg.limit;$batch++){
        $fresh=@()
        $waitLimit=if($batch -eq 1){15}else{8}
        $loadingOnly=$false
        for($wait=0;$wait -lt $waitLimit;$wait++){
            Check-Stop
            if($wait -gt 0){Start-Sleep -Milliseconds 1200}
            $page=Read-Page
            $loadingOnly=$page.rows.Count -le 3 -and $page.rows.name -contains '加载中，请稍候'
            if($loadingOnly -and $waitLimit -lt 30){
                $waitLimit=30
                Write-Event @{message='BOSS 搜索页仍在加载，正在等待职位列表'}
            }
            $fresh=@($page.links|Where-Object {!$seen.Contains($_.href)})
            if($fresh.Count){break}
            if($batch -gt 1 -and $wait -in @(2,5)){Scroll-JobList $page}
        }
        if(!$fresh.Count){
            if($loadingOnly){throw 'BOSS 搜索页持续显示“加载中，请稍候”，请在授权窗口确认页面加载完成后重试'}
            if(!$count -and !$duplicates){throw '未读取到职位，请检查筛选条件、登录或验证提示'}
            $reason='未加载到新职位'; break
        }
        Write-Event @{batch=$batch;found=$fresh.Count;searchURL=$script:lockedUrl}
        foreach($link in $fresh){
            Check-Stop
            if(!$seen.Add($link.href)){continue}
            if($link.href -cmatch '/job_detail/([\w~-]+)\.html$' -and $existingIds.Contains($Matches[1])){
                $duplicates++
                Write-Event @{skipped=1}
                continue
            }
            $job=Read-Detail $link $page
            if(!$job){
                $selected=$page.links|Where-Object {$_.href -ceq $link.href}|Select-Object -First 1
                if($selected -and [Native.BossForeground]::IsIconic($browserWindow)){
                    $scrollItem=$null
                    if($selected.node.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern,[ref]$scrollItem)){
                        $scrollItem.ScrollIntoView()
                    }
                }
                $invoked=$false
                try { $invoked=Invoke-Control $selected } catch [System.Windows.Automation.ElementNotAvailableException] {}
                for($attempt=0;$attempt -lt 8;$attempt++){
                    if(!$invoked){break}
                    Check-Stop
                    if($attempt -gt 0){
                        $delay=if($attempt -le 2){250}else{1250}
                        Start-Sleep -Milliseconds $delay
                    }
                    $page=Read-Page
                    $job=Read-Detail $link $page
                    if($job){break}
                }
            }
            if(!$job){
                # The card can disappear temporarily while the list re-renders.
                for($retry=0;$retry -lt 2 -and !$job;$retry++){
                    Check-Stop
                    $page=Read-Page
                    $job=Read-Detail $link $page
                    if($job){break}
                    $selected=$page.links|Where-Object {$_.href -ceq $link.href}|Select-Object -First 1
                    try { $invoked=Invoke-Control $selected } catch [System.Windows.Automation.ElementNotAvailableException] { $invoked=$false }
                    if(!$invoked){continue}
                    for($wait=0;$wait -lt 5;$wait++){
                        Check-Stop
                        Start-Sleep -Milliseconds 650
                        $page=Read-Page
                        $job=Read-Detail $link $page
                        if($job){break}
                    }
                }
            }
            if(!$job -and [Native.BossForeground]::IsIconic($browserWindow)){
                Write-Event @{message='最小化后详情未更新，请还原授权窗口，任务将自动重试当前职位'}
                while([Native.BossForeground]::IsIconic($browserWindow)){
                    Check-Stop
                    Start-Sleep -Milliseconds 500
                }
                Write-Event @{message='正在重试当前职位'}
                $page=Read-Page
                $selected=$page.links|Where-Object {$_.href -ceq $link.href}|Select-Object -First 1
                if(Invoke-Control $selected){
                    for($retry=0;$retry -lt 6;$retry++){
                        Start-Sleep -Milliseconds 600
                        $page=Read-Page
                        $job=Read-Detail $link $page
                        if($job){break}
                    }
                }
                Write-Event @{message='正在读取职位详情'}
            }
            if($job){
                if($job.expand){
                    $invoke=$null
                    try {
                        if($job.expand.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
                            $invoke.Invoke()
                            Start-Sleep -Milliseconds 600
                            $page=Read-Page
                            $expanded=Read-Detail $link $page
                            if($expanded -and $expanded.jdText.Length -gt $job.jdText.Length){$job=$expanded}
                        }
                    } catch [System.Windows.Automation.ElementNotAvailableException] {}
                }
                $job.Remove('expand')
                if($cfg.mode -eq 'deep'){
                    $job=Read-DeepJob $job $page
                }
                Check-Stop
                Write-Event @{job=$job}
                $count++
                if($cfg.mode -eq 'deep' -and $count -lt $cfg.limit){
                    $page=Read-Page
                }
            }elseif($link.href -cmatch '^https://www\.zhipin\.com/job_detail/[\w~-]+\.html$' -and $link.name.Trim()){
                Check-Stop
                Write-Event @{job=@{url=$link.href;title=$link.name.Trim();deepStatus='详情重试未成功，已保留职位链接和标题，待补采'};pendingDetail=$true}
                $count++
            }else{
                Write-Event @{skipped=1;message='一条搜索结果缺少可核验的职位标题或链接'}
            }
            if($count -ge $cfg.limit){break}
        }
        if($count -ge $cfg.limit){break}
        Scroll-JobList $page
    }
    if(!$count -and !$duplicates){throw '未获取到可核验的职位'}
    if($duplicates){$reason+=" · 跳过 $duplicates 条已采集职位"}
    if($script:retainedTabs){$reason+=" · 有 $script:retainedTabs 个详情标签未确认关闭"}
    Write-Event @{done=$reason}
} catch {
    if($_.Exception -is [OperationCanceledException] -or ($browserWindow -and ![Native.BossForeground]::IsWindow($browserWindow))){
        Write-Event @{cancelled='授权浏览器已关闭，采集已取消，已保存的结果仍可查看'}
    }else{
        Write-Event @{error=$_.Exception.Message;line=$_.InvocationInfo.ScriptLineNumber}
    }
} finally {
    if($targetDesktop -eq 'BossCapture' -and $browserWindow -and [Native.BossForeground]::IsWindow($browserWindow)){
        [void][Native.BossForeground]::PostMessage($browserWindow,0x10,[IntPtr]::Zero,[IntPtr]::Zero)
    }
}
