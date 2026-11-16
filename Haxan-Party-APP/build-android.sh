#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "==================================================="
echo "       HAXAN PARTY - BUILD ANDROID (DEBUG APK)     "
echo "==================================================="
echo

echo "[1/6] Verificando ferramentas e ambiente do sistema..."

if ! command -v node >/dev/null 2>&1; then
  echo "[ERRO] Node.js nao foi encontrado no PATH."
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "[ERRO] NPM nao foi encontrado no PATH."
  exit 1
fi

# Configurar JAVA_HOME para o JDK 21
if [ -z "${JAVA_HOME:-}" ]; then
  for candidate in \
    "$HOME/Android/jdk-21" \
    "/usr/lib/jvm/java-21-openjdk-amd64" \
    "/usr/lib/jvm/temurin-21-jdk-amd64"; do
    if [ -d "$candidate" ]; then
      export JAVA_HOME="$candidate"
      break
    fi
  done
fi

if [ -n "${JAVA_HOME:-}" ]; then
  echo " - JAVA_HOME: $JAVA_HOME"
  export PATH="$JAVA_HOME/bin:$PATH"
elif ! command -v java >/dev/null 2>&1; then
  echo "[ERRO] JAVA_HOME nao definido e java nao encontrado no PATH."
  exit 1
fi

# Configurar ANDROID_HOME / SDK
if [ -z "${ANDROID_HOME:-}" ]; then
  for candidate in \
    "${ANDROID_SDK_ROOT:-}" \
    "$HOME/Android/Sdk" \
    "/opt/android-sdk"; do
    if [ -n "$candidate" ] && [ -d "$candidate" ]; then
      export ANDROID_HOME="$candidate"
      break
    fi
  done
fi

if [ -z "${ANDROID_HOME:-}" ]; then
  echo "[ERRO] ANDROID_HOME nao foi detectado."
  exit 1
fi

export ANDROID_SDK_ROOT="$ANDROID_HOME"
echo " - ANDROID_HOME: $ANDROID_HOME"

if [ ! -d "android" ]; then
  echo "[ERRO] Pasta android nao encontrada no projeto! Execute npx cap add android primeiro."
  exit 1
fi

if [ ! -f "android/local.properties" ]; then
  printf 'sdk.dir=%s\n' "$ANDROID_HOME" > "android/local.properties"
  echo " - Arquivo android/local.properties gerado com sucesso."
fi

echo
echo "[2/6] Verificando dependencias do projeto (node_modules)..."
if [ ! -d "node_modules" ]; then
  npm install
else
  echo " - Dependencias do NPM verificadas."
fi

echo
echo "[3/6] Executando: npm run build..."
npm run build
echo " [OK] Build do frontend concluido!"

echo
echo "[4/6] Executando: npx cap sync..."
npx cap sync
echo " [OK] Sincronizacao do Capacitor concluida!"

echo
echo "[5/6] Preparando Gradle..."
if [ ! -f "android/gradlew" ]; then
  echo "[ERRO] android/gradlew nao encontrado!"
  exit 1
fi
chmod +x android/gradlew

echo "[6/6] Executando: ./gradlew assembleDebug..."
(cd android && ./gradlew assembleDebug)

APK_PATH="$SCRIPT_DIR/android/app/build/outputs/apk/debug/app-debug.apk"
if [ ! -f "$APK_PATH" ]; then
  echo "[ERRO] O build finalizou, mas o APK nao foi encontrado em: $APK_PATH"
  exit 1
fi

WEB_PUBLIC_DIR="$SCRIPT_DIR/../Haxan-Party-WEB/public"
mkdir -p "$WEB_PUBLIC_DIR"
cp -f "$APK_PATH" "$WEB_PUBLIC_DIR/haxan-party.apk"

echo
echo "==================================================="
echo "            BUILD CONCLUIDO COM SUCESSO!           "
echo "==================================================="
echo " APK gerado em: $APK_PATH"
echo " APK disponibilizado para download em: $WEB_PUBLIC_DIR/haxan-party.apk"

