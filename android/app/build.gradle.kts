plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val webHost: String = providers.gradleProperty("webHost").get()
val runNumber: Int = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

android {
    namespace = "fr.japon.quickadd"
    compileSdk = 35

    defaultConfig {
        applicationId = "fr.japon.quickadd"
        minSdk = 26
        targetSdk = 35
        versionCode = runNumber
        versionName = "1.0.$runNumber"
        buildConfigField("String", "WEB_HOST", "\"$webHost\"")
        manifestPlaceholders["webHost"] = webHost
        // Les guillemets doivent être échappés dans une ressource texte Android.
        fun esc(s: String) = s.replace("\"", "\\\"")
        resValue(
            "string", "asset_statements",
            esc("""[{"relation": ["delegate_permission/common.handle_all_urls"], "target": {"namespace": "web", "site": "https://$webHost"}}]"""),
        )
        for (tab in listOf("note", "task", "idea")) {
            resValue(
                "string", "share_target_$tab",
                esc("""{"action": "https://$webHost/share/$tab", "method": "POST", "enctype": "multipart/form-data", """ +
                    """"params": {"title": "title", "text": "text", "url": "url", "files": [{"name": "files", "accept": ["*/*"]}]}}"""),
            )
        }
    }

    // La clé de signature n'est jamais dans le dépôt : elle vient des secrets GitHub (variables d'environnement).
    signingConfigs {
        create("release") {
            val path = System.getenv("ANDROID_KEYSTORE_PATH")
            if (path != null) {
                storeFile = file(path)
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = "quickadd"
                keyPassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (System.getenv("ANDROID_KEYSTORE_PATH") != null) signingConfigs.getByName("release") else null
        }
    }

    buildFeatures { buildConfig = true }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
}
