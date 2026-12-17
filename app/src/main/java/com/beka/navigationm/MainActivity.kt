package com.beka.navigationm
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.Composable


class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            class MainActivity : ComponentActivity() {
                override fun onCreate(savedInstanceState: Bundle?) {
                    super.onCreate(savedInstanceState)
                    enableEdgeToEdge()
                    setContent {

                        data class PersonModel(
                            val id: Int,
                            val name: String,
                            val image: String,
                        )


                        val personList = listOf(
                            PersonModel(id = 0, name = "Durdana", image = "https://picsum.photos/id/324/100/100"),
                            PersonModel(id = 1, name = "Gulbanu", image = "https://picsum.photos/id/32/100/100"),
                            PersonModel(id = 2, name = "Bagdat", image = "https://picsum.photos/id/43/100/100"),
                            PersonModel(id = 3, name = "Durdana", image = "https://picsum.photos/id/23/100/100"),
                        )}}}}}}



