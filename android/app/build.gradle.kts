import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Clé de signature hors du dépôt : ~/.signing/blocaille/signing.properties
val signing: Properties? = File(System.getProperty("user.home"), ".signing/blocaille/signing.properties")
    .takeIf { it.isFile }?.let { f -> Properties().apply { f.inputStream().use { load(it) } } }

android {
    namespace = "com.demalet.blocaille"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.demalet.blocaille"
        minSdk = 26
        targetSdk = 35
        versionCode = (property("blocaille.versionCode") as String).toInt()
        versionName = property("blocaille.versionName") as String
    }
    signingConfigs {
        if (signing != null) create("blocaille") {
            storeFile = file(signing.getProperty("storeFile"))
            storePassword = signing.getProperty("storePassword")
            keyAlias = signing.getProperty("keyAlias")
            keyPassword = signing.getProperty("keyPassword")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("blocaille")
        }
        debug { signingConfigs.findByName("blocaille")?.let { signingConfig = it } }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
    // Sans objet : l'application n'a aucun fragment, seul play-services en amène une vieille version.
    lint { disable += "InvalidFragmentVersionForActivityResult" }
    // Le jeu lui-même est la page web du dossier web/, embarquée telle quelle.
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("game"))
}

val game by tasks.registering(Sync::class) { from(rootProject.file("../web")); into(layout.buildDirectory.dir("game/web")) }
tasks.named("preBuild") { dependsOn(game) }

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.gms:play-services-nearby:19.3.0")
}
