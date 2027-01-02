plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val run = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

android {
    namespace = "de.todorotech.fit"
    compileSdk = 36
    defaultConfig {
        applicationId = "de.todorotech.fit"
        minSdk = 28
        targetSdk = 35
        versionCode = run
        versionName = "1.0.$run"
    }
    buildFeatures { buildConfig = true }
    // Zwei Ausgaben aus einem Code: „Todorotech Fit Sync“ und „Immerjung Schritte“ (große Schrift, Kopplung per Tipp)
    flavorDimensions += "app"
    productFlavors {
        create("fit") {
            dimension = "app"
            buildConfigField("String", "API", "\"https://todorotech.de/fit/api/?r=\"")
            buildConfigField("boolean", "EASY", "false")
            manifestPlaceholders["appLabel"] = "Todorotech Fit Sync"
            manifestPlaceholders["launcher"] = "de.todorotech.fit.MainActivity"
        }
        create("immerjung") {
            dimension = "app"
            applicationId = "de.todorotech.immerjung"
            buildConfigField("String", "API", "\"${project.findProperty("ijApi") ?: "https://todorotech.de/immerjung/api/?r="}\"")
            buildConfigField("boolean", "EASY", "true")
            manifestPlaceholders["appLabel"] = "Immerjung Schritte"
            manifestPlaceholders["launcher"] = "de.todorotech.fit.EasyActivity"
        }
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

// Prüft die Nachtpuls-Messung mit einem nachgestellten Brustgurt: gradle testFitReleaseUnitTest
android.testOptions.unitTests.isIncludeAndroidResources = true
android.testOptions.unitTests.all { t -> System.getenv("ROBO_DIR")?.let { t.systemProperty("robolectric.offline", "true"); t.systemProperty("robolectric.dependency.dir", it) } }
dependencies {
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
}
