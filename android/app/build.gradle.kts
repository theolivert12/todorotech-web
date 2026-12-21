plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val run = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

android {
    namespace = "de.todorotech.fit"
    compileSdk = 35
    defaultConfig {
        applicationId = "de.todorotech.fit"
        minSdk = 28
        targetSdk = 35
        versionCode = run
        versionName = "1.0.$run"
    }
    // Eigener, gleichbleibender Schlüssel, damit Updates über die alte Version installiert werden können
    signingConfigs {
        create("fit") {
            storeFile = file("../fit-debug.keystore")
            storePassword = "android"; keyAlias = "fit"; keyPassword = "android"
        }
    }
    buildTypes {
        release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName("fit") }
        debug { signingConfig = signingConfigs.getByName("fit") }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("androidx.work:work-runtime-ktx:2.9.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
}
