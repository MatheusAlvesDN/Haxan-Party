#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="$ROOT_DIR/Haxan-Party-APP"

echo "==================================================="
echo "📱 ITO / HAXAN APP - BUILD ANDROID (DEBUG APK)"
echo "==================================================="

echo ""
echo "[1/5] Verificando ferramentas (Node.js e Java)..."
if ! command -v node &> /dev/null; then
    echo "❌ Node.js não foi encontrado no PATH."
    exit 1
fi

if [ -z "$JAVA_HOME" ]; then
    if [ -d "/usr/lib/jvm/java-21-openjdk-amd64" ]; then
        export JAVA_HOME="/usr/lib/jvm/java-21-openjdk-amd64"
    elif [ -d "/usr/lib/jvm/default-java" ]; then
        export JAVA_HOME="/usr/lib/jvm/default-java"
    fi
fi

if [ -n "$JAVA_HOME" ]; then
    echo "  - JAVA_HOME: $JAVA_HOME"
    export PATH="$JAVA_HOME/bin:$PATH"
fi

if [ -z "$ANDROID_HOME" ] && [ -d "$HOME/Android/Sdk" ]; then
    export ANDROID_HOME="$HOME/Android/Sdk"
    export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
fi

if [ -n "$ANDROID_HOME" ]; then
    echo "  - ANDROID_HOME: $ANDROID_HOME"
    if [ ! -f "$APP_DIR/android/local.properties" ]; then
        echo "sdk.dir=$ANDROID_HOME" > "$APP_DIR/android/local.properties"
    fi
fi

cd "$APP_DIR"

echo ""
echo "[2/5] Verificando dependências do projeto..."
if [ ! -d "node_modules" ]; then
    npm install
fi

echo ""
echo "[3/5] Compilando o frontend (Vite)..."
npm run build

echo ""
echo "[4/5] Sincronizando com Capacitor..."
npx cap sync

echo ""
echo "[5/5] Compilando o APK com Gradle (assembleDebug)..."
cd "$APP_DIR/android"
chmod +x gradlew
./gradlew assembleDebug

APK_PATH="$APP_DIR/android/app/build/outputs/apk/debug/app-debug.apk"
WEB_PUBLIC_APK="$ROOT_DIR/Haxan-Party-WEB/public/haxan-party.apk"
echo ""
echo "==================================================="
if [ -f "$APK_PATH" ]; then
    echo "🎉 APK gerado com sucesso!"
    echo "📍 Localização: $APK_PATH"
    mkdir -p "$ROOT_DIR/Haxan-Party-WEB/public"
    cp -f "$APK_PATH" "$WEB_PUBLIC_APK"
    echo "📦 APK disponibilizado para download no FrontEnd: $WEB_PUBLIC_APK"
else
    echo "⚠️ O processo terminou, mas o APK não foi encontrado em: $APK_PATH"
fi
echo "==================================================="

