#!/usr/bin/env python3
"""Register the SafeTag OAuth callback URL scheme in generated Capacitor projects."""
from pathlib import Path
import plistlib
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ANDROID_MANIFEST = ROOT / "artifacts/safetag/android/app/src/main/AndroidManifest.xml"
IOS_INFO = ROOT / "artifacts/safetag/ios/App/App/Info.plist"

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID_NS)
ANDROID_NAME = f"{{{ANDROID_NS}}}name"
ANDROID_SCHEME = f"{{{ANDROID_NS}}}scheme"
ANDROID_HOST = f"{{{ANDROID_NS}}}host"
ANDROID_PATH = f"{{{ANDROID_NS}}}path"

if ANDROID_MANIFEST.exists():
    tree = ET.parse(ANDROID_MANIFEST)
    root = tree.getroot()
    application = root.find("application")
    if application is None:
        raise RuntimeError("Android manifest has no application element")
    activity = next(
        (node for node in application.findall("activity")
         if node.get(ANDROID_NAME, "").endswith("MainActivity")),
        None,
    )
    if activity is None:
        raise RuntimeError("Android MainActivity was not found in AndroidManifest.xml")
    already_configured = any(
        data.get(ANDROID_SCHEME) == "safetag"
        and data.get(ANDROID_HOST) == "auth"
        and data.get(ANDROID_PATH) == "/callback"
        for intent in activity.findall("intent-filter")
        for data in intent.findall("data")
    )
    if not already_configured:
        intent = ET.SubElement(activity, "intent-filter")
        ET.SubElement(intent, "action", {ANDROID_NAME: "android.intent.action.VIEW"})
        ET.SubElement(intent, "category", {ANDROID_NAME: "android.intent.category.DEFAULT"})
        ET.SubElement(intent, "category", {ANDROID_NAME: "android.intent.category.BROWSABLE"})
        ET.SubElement(intent, "data", {
            ANDROID_SCHEME: "safetag", ANDROID_HOST: "auth", ANDROID_PATH: "/callback"
        })
    ET.indent(tree, space="  ")
    tree.write(ANDROID_MANIFEST, encoding="utf-8", xml_declaration=True)
else:
    raise FileNotFoundError(ANDROID_MANIFEST)

if IOS_INFO.exists():
    with IOS_INFO.open("rb") as file:
        info = plistlib.load(file)
    url_types = info.setdefault("CFBundleURLTypes", [])
    if not any("safetag" in entry.get("CFBundleURLSchemes", []) for entry in url_types):
        url_types.append({
            "CFBundleURLName": "kr.safetag.owner",
            "CFBundleURLSchemes": ["safetag"],
        })
    with IOS_INFO.open("wb") as file:
        plistlib.dump(info, file, fmt=plistlib.FMT_XML, sort_keys=False)
else:
    raise FileNotFoundError(IOS_INFO)

print("Configured safetag://auth/callback for Android and iOS.")
