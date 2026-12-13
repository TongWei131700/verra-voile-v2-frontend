"""Submit the active GitHub workflow to production and wait for its actual result."""
import json
import os
import re
import time
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

AUDIENCE = "verra-voile-2-production"
ENDPOINT = "https://www.europewedding.cn/verravoile-release/api/actions/deploy"


def request_json(url, token, method="GET", body=None):
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    request = Request(url, headers=headers, method=method, data=body)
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
    digest = os.environ.get("VERRA_IMAGE_DIGEST", "")
    if digest and not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
        raise SystemExit("镜像摘要格式无效")
    body = None
    if digest:
        archive = {
            "imageDigest": digest,
            "archiveId": os.environ.get("VERRA_ARCHIVE_ID", ""),
            "archiveSha": os.environ.get("VERRA_ARCHIVE_SHA", ""),
            "imageId": os.environ.get("VERRA_IMAGE_ID", ""),
            "archiveToken": os.environ.get("VERRA_ARCHIVE_TOKEN", ""),
        }
        if not all(archive.values()):
            raise SystemExit("缺少加密镜像发布参数")
        body = json.dumps(archive).encode()
    endpoint = ENDPOINT + "-image" if digest else ENDPOINT
    job = request_json(endpoint, token, "POST", body)
    print(f"已提交 {os.environ['GITHUB_SHA'][:12]}，等待生产验收。")
    deadline = time.monotonic() + 22 * 60
    while job["running"] and time.monotonic() < deadline:
        time.sleep(10)
        if time.monotonic() >= refresh_at:
            token = github_identity()
            refresh_at = time.monotonic() + 180
        job = request_json(endpoint, token)
    if job["running"]:
        raise SystemExit("等待生产验收超时，请核实服务器状态。")
    if not job.get("ok"):
        raise SystemExit(job["message"])
    if digest and (job.get("sha") != os.environ["GITHUB_SHA"] or job.get("digest") != digest):
        raise SystemExit("生产回执与目标镜像不一致")
    print(job["message"])
    if digest:
        print(f"线上镜像 {digest}")


if __name__ == "__main__":
    main()
