#!/bin/bash
# build_all.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "🚀 Building React Native Rust Zlib..."

AUTO_CONFIRM=false
while getopts "y" opt; do
  case $opt in
    y)
      AUTO_CONFIRM=true
      echo "🤖 Auto-confirm enabled (-y)"
      ;;
    \?)
      echo "Invalid option: -$OPTARG" >&2
      exit 1
      ;;
  esac
done

echo "🧹 Cleaning previous builds..."
cargo clean

echo "🔧 Building Rust library..."
cargo build --release

if [ $? -ne 0 ]; then
    echo "❌ Failed to build Rust library"
    exit 1
fi

echo "✅ Rust library built successfully"

# iOS Build
if [ "$AUTO_CONFIRM" = true ]; then
    REPLY="y"
else
    read -p "Do you want to build iOS libraries? (y/n): " -n 1 -r
    echo
fi
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "📱 Building iOS libraries..."
    mkdir -p target/xcframework
    export IPHONEOS_DEPLOYMENT_TARGET="${IPHONEOS_DEPLOYMENT_TARGET:-15.1}"
    
    IOS_TARGETS=("x86_64-apple-ios" "aarch64-apple-ios-sim" "aarch64-apple-ios" "x86_64-apple-ios-macabi" "aarch64-apple-ios-macabi")
    
    for target in "${IOS_TARGETS[@]}"; do
        echo "  Building for $target..."
        cargo build --target "$target" --release
        
        if [ $? -ne 0 ]; then
            echo "❌ Failed to build for $target"
            exit 1
        fi
    done
    
    # ===== Dynamic Framework Build =====
    
    # Create universal simulator dynamic library
    echo "  Creating universal simulator dynamic library..."
    mkdir -p target/universal/ios-sim
    xcrun lipo -create \
        target/x86_64-apple-ios/release/librust_c_zlib.dylib \
        target/aarch64-apple-ios-sim/release/librust_c_zlib.dylib \
        -output target/universal/ios-sim/librust_c_zlib.dylib
    
    # Create device dynamic library directory
    echo "  Preparing device dynamic library..."
    mkdir -p target/universal/ios-device
    cp target/aarch64-apple-ios/release/librust_c_zlib.dylib \
       target/universal/ios-device/librust_c_zlib.dylib

    # Create Mac Catalyst dynamic library
    echo "  Creating Mac Catalyst dynamic library..."
    mkdir -p target/universal/ios-macabi
    xcrun lipo -create \
        target/x86_64-apple-ios-macabi/release/librust_c_zlib.dylib \
        target/aarch64-apple-ios-macabi/release/librust_c_zlib.dylib \
        -output target/universal/ios-macabi/librust_c_zlib.dylib
       
    # Set correct install_name
    echo "  Setting install names..."
    install_name_tool -id @rpath/RNZlib.framework/RNZlib \
        target/universal/ios-sim/librust_c_zlib.dylib
    install_name_tool -id @rpath/RNZlib.framework/RNZlib \
        target/universal/ios-device/librust_c_zlib.dylib
    install_name_tool -id @rpath/RNZlib.framework/Versions/A/RNZlib \
        target/universal/ios-macabi/librust_c_zlib.dylib
        
    # Create Framework structure
    echo "  Creating Framework structure..."
    FRAMEWORK_SIM="target/universal/ios-sim/RNZlib.framework"
    FRAMEWORK_DEVICE="target/universal/ios-device/RNZlib.framework"
    FRAMEWORK_MACABI="target/universal/ios-macabi/RNZlib.framework"
    
    # Clean old Framework
    rm -rf "$FRAMEWORK_SIM" "$FRAMEWORK_DEVICE" "$FRAMEWORK_MACABI"
    
    # Create Simulator Framework
    mkdir -p "$FRAMEWORK_SIM/Headers"
    cp target/universal/ios-sim/librust_c_zlib.dylib "$FRAMEWORK_SIM/RNZlib"
    cp include/*.h "$FRAMEWORK_SIM/Headers/"
    
    # Create Device Framework
    mkdir -p "$FRAMEWORK_DEVICE/Headers"
    cp target/universal/ios-device/librust_c_zlib.dylib "$FRAMEWORK_DEVICE/RNZlib"
    cp include/*.h "$FRAMEWORK_DEVICE/Headers/"

    # Create Mac Catalyst Framework (macOS deep bundle)
    mkdir -p "$FRAMEWORK_MACABI/Versions/A/Headers"
    mkdir -p "$FRAMEWORK_MACABI/Versions/A/Resources"
    cp target/universal/ios-macabi/librust_c_zlib.dylib "$FRAMEWORK_MACABI/Versions/A/RNZlib"
    cp include/*.h "$FRAMEWORK_MACABI/Versions/A/Headers/"
    pushd "$FRAMEWORK_MACABI/Versions" > /dev/null
    ln -s "A" "Current"
    popd > /dev/null
    pushd "$FRAMEWORK_MACABI" > /dev/null
    ln -s "Versions/Current/Headers" "Headers"
    ln -s "Versions/Current/Resources" "Resources"
    ln -s "Versions/Current/RNZlib" "RNZlib"
    popd > /dev/null
    
    # Create Info.plist for Frameworks
    cat > "$FRAMEWORK_SIM/Info.plist" << 'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleExecutable</key>
    <string>RNZlib</string>
    <key>CFBundleIdentifier</key>
    <string>com.iwater.RNZlib</string>
    <key>CFBundleName</key>
    <string>RNZlib</string>
    <key>CFBundlePackageType</key>
    <string>FMWK</string>
    <key>CFBundleVersion</key>
    <string>1.0</string>
    <key>CFBundleShortVersionString</key>
    <string>1.0</string>
    <key>MinimumOSVersion</key>
    <string>15.1</string>
</dict>
</plist>
PLIST
    cp "$FRAMEWORK_SIM/Info.plist" "$FRAMEWORK_DEVICE/Info.plist"
    cp "$FRAMEWORK_SIM/Info.plist" "$FRAMEWORK_MACABI/Versions/A/Resources/Info.plist"
    
    # Generate XCFramework
    echo "  Creating XCFramework..."
    rm -rf target/xcframework/RNZlib.xcframework
    
    xcodebuild -create-xcframework \
        -framework "$FRAMEWORK_SIM" \
        -framework "$FRAMEWORK_DEVICE" \
        -framework "$FRAMEWORK_MACABI" \
        -output target/xcframework/RNZlib.xcframework
    
    if [ $? -eq 0 ]; then
        echo "✅ iOS XCFramework built successfully!"
    else
        echo "❌ Failed to create XCFramework"
        exit 1
    fi
fi

# Android Build
if [ "$AUTO_CONFIRM" = true ]; then
    REPLY="y"
else
    read -p "Do you want to build Android libraries? (y/n): " -n 1 -r
    echo
fi
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "🤖 Building Android libraries..."
    
    if [ -z "$ANDROID_NDK_HOME" ]; then
        # Default fallback
        ANDROID_NDK_HOME="$HOME/Library/Android/sdk/ndk/27.1.12297006"
    fi
    
    ANDROID_TARGETS=(
        "aarch64-linux-android"
        "armv7-linux-androideabi" 
        "i686-linux-android"
        "x86_64-linux-android"
    )
    
    for target in "${ANDROID_TARGETS[@]}"; do
        echo "  Building for $target..."
        RUSTFLAGS="-C link-arg=-Wl,-z,max-page-size=16384" cargo ndk --target "$target" --platform 21 build --release
        
        if [ $? -ne 0 ]; then
            echo "❌ Failed to build for $target"
            exit 1
        fi
    done
    
    echo "✅ Android libraries built successfully!"
fi

echo "🧪 Running Rust tests..."
cargo test -- --test-threads=1 --nocapture

echo ""
echo "🎉 Build completed for RNZlib!"
