import os
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request

from magic_service import MagicError, generate_magic_report, get_settings

load_dotenv(Path(__file__).resolve().parent / ".env")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 32 * 1024
app.json.ensure_ascii = False


@app.after_request
def magic_response_headers(response):
    if request.path == "/magic" or request.path.startswith("/magic/"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Robots-Tag"] = "noindex"
        response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/magic")
def magic():
    settings = get_settings()
    return render_template(
        "magic.html",
        vk_app_id=settings.vk_app_id,
        vk_redirect_url=settings.vk_redirect_url,
        vk_scope=settings.vk_scope,
        magic_configured=settings.configured,
    )


@app.post("/magic/report")
def magic_report():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Ожидается JSON-запрос.", "code": "bad_request"}), 400

    user_access_token = payload.get("access_token")
    if not isinstance(user_access_token, str) or not user_access_token.strip():
        return jsonify(
            {"error": "Не передан токен авторизации VK ID.", "code": "missing_token"}
        ), 400

    try:
        result = generate_magic_report(user_access_token.strip())
    except MagicError as error:
        return jsonify({"error": error.message, "code": error.code}), error.status_code
    except Exception:
        app.logger.exception("Unexpected error in /magic/report")
        return jsonify(
            {"error": "Внутренняя ошибка сервиса. Попробуйте ещё раз.", "code": "internal"}
        ), 500

    return jsonify(result)


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG") == "1",
    )
