"""Submit the active GitHub workflow to production and wait for its actual result."""
import json
import os
import time
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

AUDIENCE = "verra-voile-2-production"
ENDPOINT = "https://www.europewedding.cn/verravoile-release/api/actions/deploy"


def request_json(url, token, method="GET"):
    request = Request(url, headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
                      method=method)
    try:
        with urlopen(request, timeout=30) as response:
            return json.load(response)
    except HTTPError as error:
        try:
            details = json.load(error).get("error")
        except ValueError:
            details = None
        raise SystemExit(details or f"HTTP {error.code}") from None


def github_identity():
    oidc_url = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&" + urlencode({"audience": AUDIENCE})
    return request_json(oidc_url, os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"])["value"]


def main():
    token = github_identity()
    refresh_at = time.monotonic() + 180
    job = request_json(ENDPOINT, token, "POST")
    print(f"已提交 {os.environ['GITHUB_SHA'][:12]}，等待生产验收。")
    deadline = time.monotonic() + 22 * 60
    while job["running"] and time.monotonic() < deadline:
        time.sleep(10)
        if time.monotonic() >= refresh_at:
            token = github_identity()
            refresh_at = time.monotonic() + 180
        job = request_json(ENDPOINT, token)
    if job["running"]:
        raise SystemExit("等待生产验收超时，请核实服务器状态。")
    if not job.get("ok"):
        raise SystemExit(job["message"])
    print(job["message"])


if __name__ == "__main__":
    main()
