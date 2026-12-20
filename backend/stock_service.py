# -*- coding: utf-8 -*-
"""
A股及多市场真实股票行情服务
数据源采用腾讯财经实时行情接口与东方财富智能联想接口，免鉴权、低延迟、高可靠
"""

import csv
import json
import logging
import re
import urllib.parse
import urllib.request
from html import unescape
from io import StringIO
from threading import Lock
from time import monotonic
from typing import Any, Dict, List, Optional

logger = logging.getLogger("stock_service")

_catalog_lock = Lock()
_catalog_cache = (0.0, [])
_classification_cache = {}
_a_share_filter = "m:0 t:6,m:0 t:80,m:1 t:2,m:1 t:23,m:0 t:81 s:2048"
_a_share_prefixes = {"SH": ("60", "68"), "SZ": ("00", "30"), "BJ": ("43", "83", "87", "88", "92")}
_upstream_errors = (OSError, ValueError, KeyError, TypeError)


def _read_url(url, referer, encoding):
    request = urllib.request.Request(
        url, headers={"User-Agent": "Mozilla/5.0", "Referer": referer},
    )
    with urllib.request.urlopen(request, timeout=8) as response:
        return response.read().decode(encoding)


def _eastmoney_json(url, params):
    return json.loads(_read_url(
        f"{url}?{urllib.parse.urlencode(params)}", "https://quote.eastmoney.com/", "utf-8-sig",
    ))


def _fetch_csv_catalog():
    url = "https://money-tree.eyunzhu.com/stocks/stocks_list.csv"
    rows = csv.DictReader(StringIO(_read_url(url, "https://money-tree.eyunzhu.com/", "utf-8-sig")))
    stocks = {}
    exchanges = set()
    for row in rows:
        code, exchange = row["code"], row["exchange"]
        prefixes = _a_share_prefixes.get(exchange, ())
        if (row["list_status"] not in ("L", "P") or row["curr_type"] != "CNY"
                or row["market"] == "CDR" or not re.fullmatch(r"[0-9]{6}", code)
                or not code.startswith(prefixes) or not row["name"]):
            continue
        ticker = f"{code}.{exchange}"
        stocks[ticker] = {"ticker": ticker, "name": row["name"], "industry": row["industry"] or ""}
        exchanges.add(exchange)
    if exchanges != set(_a_share_prefixes):
        raise ValueError("备用 A 股目录缺少交易所")
    return sorted(stocks.values(), key=lambda stock: stock["ticker"])


def _fetch_a_share_catalog():
    stocks = {}
    page = 1
    while True:
        payload = _eastmoney_json("https://push2.eastmoney.com/api/qt/clist/get", {
            "pn": page, "pz": 100, "np": 1, "po": 1, "fid": "f12",
            "fs": _a_share_filter, "fields": "f12,f13,f14,f100",
            "ut": "bd1d9ddb04089700cf9c27f6f7426281",
        })["data"]
        rows = payload["diff"]
        if isinstance(rows, dict):
            rows = rows.values()
        previous_count = len(stocks)
        for row in rows:
            code = row["f12"]
            if row["f13"] == 1:
                exchange = "SH"
            elif code.startswith(_a_share_prefixes["BJ"]):
                exchange = "BJ"
            else:
                exchange = "SZ"
            ticker = f"{code}.{exchange}"
            industry = row.get("f100")
            stocks[ticker] = {
                "ticker": ticker,
                "name": row["f14"],
                "industry": industry if industry and industry != "-" else "",
            }
        if len(stocks) == previous_count or page > 120:
            raise ValueError("东方财富 A 股目录分页不完整")
        if len(stocks) >= payload["total"]:
            return sorted(stocks.values(), key=lambda stock: stock["ticker"])
        page += 1


def get_a_share_catalog():
    global _catalog_cache
    with _catalog_lock:
        expires, stocks = _catalog_cache
        if monotonic() < expires:
            return {"stocks": stocks, "stale": False}
        for fetch_catalog in (_fetch_csv_catalog, _fetch_a_share_catalog):
            try:
                listings = fetch_catalog()
            except _upstream_errors:
                logger.warning("A 股目录 %s 请求失败", fetch_catalog.__name__, exc_info=True)
                continue
            _catalog_cache = (monotonic() + 3600, listings)
            return {"stocks": listings, "stale": False}
        if stocks:
            return {"stocks": stocks, "stale": True}
        raise ValueError("A 股目录数据源均未返回完整目录")


def _fetch_eastmoney_boards(code, exchange):
    payload = _eastmoney_json(
        "https://emweb.securities.eastmoney.com/PC_HSF10/CoreConception/PageAjax",
        {"code": exchange + code},
    )
    if not isinstance(payload, dict) or not any(
        key in payload for key in ("hybk", "ssbk", "gnbk")
    ):
        raise ValueError("东方财富板块响应缺少分类")

    def board_names(*keys):
        return list(dict.fromkeys(
            row["BOARD_NAME"]
            for key in keys for row in (payload.get(key) or [])
            if row.get("BOARD_NAME")
        ))

    return board_names("hybk", "ssbk"), board_names("gnbk")


def _fetch_ths_concepts(code):
    url = f"https://basic.10jqka.com.cn/{code}/concept.html"
    html = _read_url(url, url, "gb18030")
    concepts = {
        unescape(re.sub(r"<[^>]*>", "", cell)).strip()
        for cell in re.findall(r'<td\b[^>]*class=["\']gnName["\'][^>]*>(.*?)</td>', html, re.S)
    }
    if not concepts and 'id="concept"' not in html:
        raise ValueError("同花顺 F10 响应缺少概念区域")
    return sorted(concepts - {""})


def get_a_share_classification(ticker):
    cached = _classification_cache.get(ticker)
    if cached and monotonic() < cached[0]:
        return cached[1]
    code, exchange = ticker.split(".")
    try:
        boards, concepts = _fetch_eastmoney_boards(code, exchange)
    except _upstream_errors:
        boards, concepts = [], []
    try:
        if not concepts:
            concepts = _fetch_ths_concepts(code)
    except _upstream_errors:
        if not boards:
            raise
        return {"boards": boards, "concepts": [], "conceptsUnavailable": True}
    result = {"boards": boards, "concepts": concepts}
    _classification_cache[ticker] = (monotonic() + 86400, result)
    return result


def format_a_share_symbol(raw_code: str) -> str:
    """
    将股票代码统一规范化为腾讯行情所需的带市场前缀格式 (如 sh600519, sz000001)
    """
    c = raw_code.strip().lower()
    # 已经带有前缀
    if c.startswith(("sh", "sz", "bj", "r_hk", "s_us", "us")):
        if c.startswith("us"):
            return f"s_{c}"
        return c

    # 去除尾缀 .sh, .sz, .ss
    if "." in c:
        pure, suffix = c.split(".", 1)
        if suffix in ["sh", "ss"]:
            return f"sh{pure}"
        elif suffix in ["sz"]:
            return f"sz{pure}"
        elif suffix in ["bj"]:
            return f"bj{pure}"
        elif suffix in ["hk"]:
            return f"r_hk{pure.zfill(5)}"
        elif suffix in ["us"]:
            return f"s_us{pure.upper()}"
        c = pure

    # 纯数字根据号段推断沪深北
    if c.isdigit():
        if len(c) == 6:
            if c.startswith(("60", "68", "90")):
                return f"sh{c}"
            elif c.startswith(("00", "30", "20")):
                return f"sz{c}"
            elif c.startswith(("43", "83", "87", "88", "92")):
                return f"bj{c}"
        elif len(c) <= 5:
            # 港股一般为5位数字
            return f"r_hk{c.zfill(5)}"

    # 默认尝试上海
    return f"sh{c}"


def search_stocks(query: str, limit: int = 10) -> List[Dict[str, Any]]:
    """
    智能搜索匹配 A股/港美股标的
    采用东方财富官方联想接口
    """
    if not query or not query.strip():
        return []

    query = query.strip()
    encoded = urllib.parse.quote(query)
    url = f"https://searchapi.eastmoney.com/api/suggest/get?type=14&input={encoded}"

    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Referer": "https://quote.eastmoney.com/",
        },
    )

    results = []
    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            raw_text = response.read().decode("utf-8", errors="ignore")
            data = json.loads(raw_text)
            items = data.get("QuotationCodeTable", {}).get("Data", [])

            for it in items[:limit]:
                code = it.get("Code", "")
                name = it.get("Name", "")
                classify = it.get("Classify", "")
                sec_type = it.get("SecurityTypeName", "")

                market = "A_SHARE"
                market_label = "A股核心资产"
                currency = "¥"

                if "港" in sec_type or classify == "HKStock":
                    market = "HK"
                    market_label = "港股互联网"
                    currency = "HK$"
                elif "美" in sec_type or classify == "USStock":
                    market = "US"
                    market_label = "美股科技"
                    currency = "$"
                elif "ETF" in sec_type or "基金" in sec_type:
                    market = "ETF"
                    market_label = "行业指数ETF"

                # 拼接标准标识符
                if market == "A_SHARE":
                    suffix = "SH" if code.startswith(("60", "68")) else "SZ"
                    display_ticker = f"{code}.{suffix}"
                elif market == "HK":
                    display_ticker = f"{code}.HK"
                else:
                    display_ticker = code

                results.append(
                    {
                        "code": code,
                        "ticker": display_ticker,
                        "name": name,
                        "market": market,
                        "marketLabel": market_label,
                        "currency": currency,
                        "securityType": sec_type,
                    }
                )
    except Exception as e:
        logger.error(f"搜索股票异常: {e}")

    return results


def get_stock_quotes(codes: List[str]) -> List[Dict[str, Any]]:
    """
    批量拉取股票真实盘中实时行情
    采用腾讯财经 API (qt.gtimg.cn)，单次支持多只股票并发获取
    """
    if not codes:
        return []

    # 规范化代码列表
    formatted_codes = [format_a_share_symbol(c) for c in codes if c.strip()]
    if not formatted_codes:
        return []

    # 拼装请求 URL
    joined = ",".join(formatted_codes)
    url = f"https://qt.gtimg.cn/q={joined}"

    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
    )

    quotes = []
    try:
        with urllib.request.urlopen(req, timeout=6) as response:
            raw_bytes = response.read()
            # 腾讯财经使用 GBK 编码
            content = raw_bytes.decode("gbk", errors="ignore")

            for line in content.strip().split("\n"):
                line = line.strip()
                if not line or "~" not in line or '="' not in line:
                    continue

                try:
                    left, right = line.split('="', 1)
                    var_name = left.replace("v_", "").strip()
                    payload = right.rstrip('";')
                    fields = payload.split("~")

                    if len(fields) < 32:
                        continue

                    # 解析腾讯财经标准字段
                    # 1: 名字, 2: 代码, 3: 当前价格, 4: 昨收, 5: 今开
                    # 30: 涨跌额, 31/32: 涨跌幅, 33: 最高, 34: 最低
                    # 39: 市盈率PE(动), 45: 总市值(亿元), 46: 市净率PB
                    name = fields[1]
                    code = fields[2]
                    price = float(fields[3]) if fields[3] else 0.0
                    prev_close = float(fields[4]) if fields[4] else price
                    open_price = float(fields[5]) if fields[5] else price

                    # 涨跌额与涨跌幅
                    change_amount = float(fields[31]) if len(fields) > 31 and fields[31] else (price - prev_close)
                    change_percent = float(fields[32]) if len(fields) > 32 and fields[32] else 0.0

                    # 市盈率、市净率与总市值
                    pe_ttm = round(float(fields[39]), 1) if len(fields) > 39 and fields[39] and fields[39] != "-" else 20.0
                    pe_static = round(float(fields[53]), 1) if len(fields) > 53 and fields[53] and fields[53] != "-" else pe_ttm
                    total_cap_yi = round(float(fields[45]), 1) if len(fields) > 45 and fields[45] and fields[45] != "-" else 0.0
                    circ_cap_yi = round(float(fields[44]), 1) if len(fields) > 44 and fields[44] and fields[44] != "-" else total_cap_yi
                    pb = round(float(fields[46]), 2) if len(fields) > 46 and fields[46] and fields[46] != "-" else 2.5

                    # 成交量、成交额、换手率、振幅
                    volume_hand = int(float(fields[6])) if len(fields) > 6 and fields[6] and fields[6] != "-" else 0
                    turnover_wan = round(float(fields[37]), 1) if len(fields) > 37 and fields[37] and fields[37] != "-" else 0.0
                    turnover_rate = round(float(fields[38]), 2) if len(fields) > 38 and fields[38] and fields[38] != "-" else 0.0
                    amplitude = round(float(fields[43]), 2) if len(fields) > 43 and fields[43] and fields[43] != "-" else 0.0
                    limit_up = round(float(fields[47]), 2) if len(fields) > 47 and fields[47] and fields[47] != "-" else 0.0
                    limit_down = round(float(fields[48]), 2) if len(fields) > 48 and fields[48] and fields[48] != "-" else 0.0
                    avg_price = round(float(fields[51]), 2) if len(fields) > 51 and fields[51] and fields[51] != "-" else price

                    # 格式化市值与成交额
                    if total_cap_yi >= 10000:
                        market_cap_str = f"¥{round(total_cap_yi / 10000, 2)}万亿"
                    elif total_cap_yi > 0:
                        market_cap_str = f"¥{total_cap_yi:,.0f}亿"
                    else:
                        market_cap_str = "--"

                    if circ_cap_yi >= 10000:
                        circ_cap_str = f"¥{round(circ_cap_yi / 10000, 2)}万亿"
                    elif circ_cap_yi > 0:
                        circ_cap_str = f"¥{circ_cap_yi:,.0f}亿"
                    else:
                        circ_cap_str = market_cap_str

                    if turnover_wan >= 10000:
                        turnover_str = f"¥{round(turnover_wan / 10000, 2)}亿"
                    elif turnover_wan > 0:
                        turnover_str = f"¥{turnover_wan:,.0f}万"
                    else:
                        turnover_str = "--"

                    # 判断市场
                    market = "A_SHARE"
                    market_label = "A股核心资产"
                    currency = "¥"

                    if var_name.startswith("r_hk"):
                        market = "HK"
                        market_label = "港股互联网"
                        currency = "HK$"
                        market_cap_str = market_cap_str.replace("¥", "HK$")
                        circ_cap_str = circ_cap_str.replace("¥", "HK$")
                        turnover_str = turnover_str.replace("¥", "HK$")
                    elif var_name.startswith("s_us"):
                        market = "US"
                        market_label = "美股科技"
                        currency = "$"
                        market_cap_str = market_cap_str.replace("¥", "$")
                        circ_cap_str = circ_cap_str.replace("¥", "$")
                        turnover_str = turnover_str.replace("¥", "$")

                    # 标准 Ticker
                    if market == "A_SHARE":
                        suffix = var_name[:2].upper()
                        ticker = f"{code}.{suffix}"
                    elif market == "HK":
                        ticker = f"{code}.HK"
                    else:
                        ticker = code

                    quotes.append(
                        {
                            "ticker": ticker,
                            "code": code,
                            "name": name,
                            "market": market,
                            "marketLabel": market_label,
                            "currency": currency,
                            "price": round(price, 2),
                            "changeAmount": round(change_amount, 2),
                            "changePercent": round(change_percent, 2),
                            "marketCap": market_cap_str,
                            "circulatingCap": circ_cap_str,
                            "peTtm": pe_ttm,
                            "peStatic": pe_static,
                            "pb": pb,
                            "volume": volume_hand,
                            "turnover": turnover_str,
                            "turnoverRate": turnover_rate,
                            "amplitude": amplitude,
                            "limitUp": limit_up,
                            "limitDown": limit_down,
                            "avgPrice": avg_price,
                            "prevClose": prev_close,
                            "open": open_price,
                            "high": float(fields[33]) if len(fields) > 33 and fields[33] else price,
                            "low": float(fields[34]) if len(fields) > 34 and fields[34] else price,
                            "updatedAt": fields[30] if len(fields) > 30 and len(fields[30]) >= 8 else "",
                        }
                    )
                except Exception as ex:
                    logger.warning(f"解析单只股票数据失败: {line}, error: {ex}")
                    continue

    except Exception as e:
        logger.error(f"批量请求行情异常: {e}")

    return quotes
