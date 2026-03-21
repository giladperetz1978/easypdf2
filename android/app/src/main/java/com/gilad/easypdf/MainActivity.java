package com.gilad.easypdf;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
	@Override
	public void onCreate(Bundle savedInstanceState) {
		registerPlugin(PdfOpenPlugin.class);
		registerPlugin(PaddleOcrPlugin.class);
		super.onCreate(savedInstanceState);
		PdfOpenPlugin.captureIntent(getIntent());
	}

	@Override
	protected void onNewIntent(Intent intent) {
		super.onNewIntent(intent);
		setIntent(intent);
		PdfOpenPlugin.captureIntent(intent);
	}
}
