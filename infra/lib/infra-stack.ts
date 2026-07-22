import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import { WebSocketLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as lambdaNode from "aws-cdk-lib/aws-lambda-nodejs";
import type { Construct } from "constructs";

const LAMBDA_NAMES = ["connect", "disconnect", "roll", "bid", "challenge", "restart"] as const;

export class InfraStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const roomsTable = new dynamodb.Table(this, "RoomsTable", {
      partitionKey: { name: "roomCode", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: "ttl",
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const connectionsTable = new dynamodb.Table(this, "ConnectionsTable", {
      partitionKey: { name: "connectionId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: "ttl",
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const sharedEnvironment = {
      ROOMS_TABLE: roomsTable.tableName,
      CONNECTIONS_TABLE: connectionsTable.tableName,
    };

    const handlers = Object.fromEntries(
      LAMBDA_NAMES.map((name) => [
        name,
        new lambdaNode.NodejsFunction(this, `${capitalize(name)}Handler`, {
          entry: path.join(__dirname, `../lambdas/${name}.ts`),
          handler: "handler",
          runtime: lambda.Runtime.NODEJS_22_X,
          environment: sharedEnvironment,
          bundling: { minify: true, sourceMap: true },
        }),
      ])
    ) as Record<(typeof LAMBDA_NAMES)[number], lambdaNode.NodejsFunction>;

    for (const fn of Object.values(handlers)) {
      roomsTable.grantReadWriteData(fn);
      connectionsTable.grantReadWriteData(fn);
    }

    const webSocketApi = new apigwv2.WebSocketApi(this, "GameWebSocketApi", {
      connectRouteOptions: {
        integration: new WebSocketLambdaIntegration("ConnectIntegration", handlers.connect),
      },
      disconnectRouteOptions: {
        integration: new WebSocketLambdaIntegration("DisconnectIntegration", handlers.disconnect),
      },
    });

    webSocketApi.addRoute("roll", {
      integration: new WebSocketLambdaIntegration("RollIntegration", handlers.roll),
    });
    webSocketApi.addRoute("bid", {
      integration: new WebSocketLambdaIntegration("BidIntegration", handlers.bid),
    });
    webSocketApi.addRoute("challenge", {
      integration: new WebSocketLambdaIntegration("ChallengeIntegration", handlers.challenge),
    });
    webSocketApi.addRoute("restart", {
      integration: new WebSocketLambdaIntegration("RestartIntegration", handlers.restart),
    });

    const stage = new apigwv2.WebSocketStage(this, "ProdStage", {
      webSocketApi,
      stageName: "prod",
      autoDeploy: true,
    });

    for (const fn of Object.values(handlers)) {
      fn.addEnvironment("WEBSOCKET_ENDPOINT", `https://${webSocketApi.apiId}.execute-api.${this.region}.amazonaws.com/${stage.stageName}`);
      stage.grantManagementApiAccess(fn);
    }

    new cdk.CfnOutput(this, "WebSocketURL", { value: stage.url });
  }
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
