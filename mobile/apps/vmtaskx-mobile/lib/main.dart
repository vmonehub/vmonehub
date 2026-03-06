import 'package:flutter/material.dart';

void main() {
  runApp(const VMTaskXMobileApp());
}

class VMTaskXMobileApp extends StatelessWidget {
  const VMTaskXMobileApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        body: Center(
          child: Text('VMTaskX Mobile App Bootstrap'),
        ),
      ),
    );
  }
}
